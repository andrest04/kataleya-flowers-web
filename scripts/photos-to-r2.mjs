// Sube a Cloudflare R2 las fotos de una copia hecha con backup-appwrite.mjs, en los tamaños
// que usa la web. No lee ni cambia nada en Appwrite: las URLs guardadas en la base de datos
// se cambian después, en otro paso, con el archivo url-map.json que deja este script.
//
// Uso:
//   node scripts/photos-to-r2.mjs <carpeta-de-la-copia>                           # solo prueba
//   node --env-file=.env scripts/photos-to-r2.mjs <carpeta-de-la-copia> --apply   # sube las fotos
//
// La prueba revisa la copia, convierte las fotos en memoria y muestra cuánto pesan.
// --apply necesita R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET y
// R2_PUBLIC_URL. Se puede repetir: las fotos que ya están en R2 no se vuelven a subir.
// Node puede mostrar el aviso MODULE_TYPELESS_PACKAGE_JSON: es normal.

import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { AwsClient } from 'aws4fetch';

import { readR2Settings } from '../src/lib/imageStorage/r2Settings.ts';
import { buildR2ImageUrl, parseR2ImageUrl, r2ImageKey } from '../src/lib/imageStorage/r2Url.ts';
import { createR2Variants, R2_CACHE_CONTROL } from '../src/lib/imageStorage/r2Variants.ts';

const PARALLEL_PHOTOS = 4;
const SOURCE_HASH_HEADER = 'x-amz-meta-source-sha256';
const STORED_URL = /https:\/\/[^\s"'\\]+\/storage\/buckets\/[A-Za-z0-9._-]+\/files\/([A-Za-z0-9._-]+)\/view\?project=[A-Za-z0-9._-]+/g;
const FOLDER_BY_TABLE = { products: 'productos', product_images: 'productos', categories: 'categorias' };
const FOLDER_PRIORITY = ['productos', 'categorias', 'contenido'];

function fail(message) {
  console.error(message);
  process.exit(1);
}

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const [backup] = args.filter((arg) => arg !== '--apply');
if (!backup) fail('Indica la carpeta de la copia');

let settings = null;
if (apply) {
  try {
    settings = readR2Settings(process.env);
  } catch (error) {
    fail(error.message);
  }
  if (!settings) fail('Faltan las variables R2_* (usa node --env-file=.env)');
}

console.log(apply ? 'modo: subir fotos' : 'modo: prueba (agrega --apply para subir las fotos)');

const problems = [];

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

async function readVerified(relativePath, expected) {
  const bytes = await readFile(path.join(backup, relativePath));
  if (sha256(bytes) !== expected) throw new Error(`${relativePath} no coincide con el manifiesto`);
  return bytes;
}

// 1. Revisar la copia y ver qué tabla usa cada foto
const manifest = JSON.parse(await readFile(path.join(backup, 'manifest.json'), 'utf8'));
if (manifest.problems.length > 0) fail('La copia está incompleta: haz una nueva antes de seguir');

const photoIds = new Set(manifest.files.map(({ id }) => id));
const folderById = new Map();
const oldUrls = new Map();

for (const [table, { sha256: expected }] of Object.entries(manifest.tables)) {
  const text = (await readVerified(`tables/${table}.json`, expected)).toString('utf8');
  const folder = FOLDER_BY_TABLE[table] ?? 'contenido';
  for (const [url, id] of text.matchAll(STORED_URL)) {
    if (!photoIds.has(id)) {
      problems.push(`${table}: usa la foto ${id}, que no está en la copia`);
      continue;
    }
    oldUrls.set(url, id);
    const current = folderById.get(id);
    if (!current || FOLDER_PRIORITY.indexOf(folder) < FOLDER_PRIORITY.indexOf(current)) folderById.set(id, folder);
  }
}
if (problems.length > 0) fail(`Copia con problemas:\n- ${problems.join('\n- ')}`);

const photos = manifest.files.map((file) => ({ ...file, folder: folderById.get(file.id) ?? 'contenido' }));
for (const { folder, id } of photos) {
  if (!parseR2ImageUrl(buildR2ImageUrl({ origin: 'https://example.com', folder, id }))) {
    fail(`El ID ${id} no sirve como nombre de carpeta en R2`);
  }
}

// 2. Convertir y subir
const client = settings && new AwsClient({
  accessKeyId: settings.accessKeyId,
  secretAccessKey: settings.secretAccessKey,
  service: 's3',
  region: 'auto',
  retries: 3,
});

async function uploadIfNeeded(key, { body, contentType }, sourceHash) {
  const url = `${settings.bucketUrl}/${key.split('/').map(encodeURIComponent).join('/')}`;
  const existing = await client.fetch(url, { method: 'HEAD' });
  if (existing.ok && existing.headers.get(SOURCE_HASH_HEADER) === sourceHash) return false;
  if (!existing.ok && existing.status !== 404) throw new Error(`${key}: R2 respondió ${existing.status} al consultar`);

  const response = await client.fetch(url, {
    method: 'PUT',
    body: new Uint8Array(body),
    headers: {
      'Cache-Control': R2_CACHE_CONTROL,
      'Content-Type': contentType,
      [SOURCE_HASH_HEADER]: sourceHash,
    },
  });
  if (!response.ok) throw new Error(`${key}: R2 respondió ${response.status} al subir`);
  return true;
}

async function verifyPublic(key, contentType) {
  const response = await fetch(`${settings.publicOrigin}/${key}`, { method: 'HEAD', redirect: 'manual' });
  if (response.status !== 200) throw new Error(`${key}: la URL pública respondió ${response.status}`);
  const served = response.headers.get('Content-Type');
  if (served !== contentType) throw new Error(`${key}: la URL pública devuelve ${served}, no ${contentType}`);
}

const bytesByName = {};
const photosByFolder = {};
let originalBytes = 0;
let uploaded = 0;
let alreadyThere = 0;

async function processPhoto({ folder, id, sha256: sourceHash }) {
  const original = await readVerified(`files/${id}`, sourceHash);
  const variants = await createR2Variants(original);
  originalBytes += original.length;
  photosByFolder[folder] = (photosByFolder[folder] ?? 0) + 1;
  for (const variant of variants) {
    bytesByName[variant.name] = (bytesByName[variant.name] ?? 0) + variant.body.length;
    if (!apply) continue;
    const key = r2ImageKey(folder, id, variant.name);
    if (await uploadIfNeeded(key, variant, sourceHash)) uploaded += 1;
    else alreadyThere += 1;
    await verifyPublic(key, variant.contentType);
  }
}

const pending = [...photos];
await Promise.all(
  Array.from({ length: PARALLEL_PHOTOS }, async () => {
    for (let photo = pending.shift(); photo; photo = pending.shift()) {
      try {
        await processPhoto(photo);
      } catch (error) {
        problems.push(`foto ${photo.id}: ${error.message}`);
      }
    }
  }),
);

// 3. Resumen y mapa de URLs
function megabytes(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB (${bytes} bytes)`;
}

console.log(`fotos: ${photos.length}, sin usar en ninguna tabla: ${photos.length - folderById.size}`);
for (const [folder, count] of Object.entries(photosByFolder)) console.log(`  ${folder}: ${count}`);
console.log(`originales: ${megabytes(originalBytes)}`);
for (const [name, bytes] of Object.entries(bytesByName)) console.log(`  ${name}: ${megabytes(bytes)}`);
if (apply) console.log(`archivos subidos: ${uploaded}, ya estaban: ${alreadyThere}`);

if (problems.length > 0) {
  console.error(`\nHay problemas, no se escribió url-map.json:\n- ${problems.join('\n- ')}`);
  process.exitCode = 1;
} else if (apply) {
  const newUrls = new Map(
    photos.map(({ folder, id }) => [id, buildR2ImageUrl({ origin: settings.publicOrigin, folder, id })]),
  );
  const target = path.join(backup, 'url-map.json');
  const map = {
    createdAt: new Date().toISOString(),
    files: Object.fromEntries(newUrls),
    urls: Object.fromEntries([...oldUrls].map(([url, id]) => [url, newUrls.get(id)])),
  };
  await writeFile(target, JSON.stringify(map, null, 2));
  console.log(`\nTodas las fotos están en R2 y se ven en su URL pública.\nMapa de URLs: ${target}`);
} else {
  console.log('\nPrueba correcta: no se subió ni se guardó nada');
}
