// Descarga una copia completa de Appwrite (tablas, esquema, fotos y usuarios) y la verifica.
// Solo lee de Appwrite: no cambia ni borra nada.
//
// Uso:
//   node --env-file=.env scripts/backup-appwrite.mjs <carpeta-fuera-del-repositorio>
//
// La copia incluye datos personales del Libro de Reclamaciones: no la subas a GitHub.
// Necesita APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID y APPWRITE_API_KEY. La clave necesita
// los permisos collections.read, documents.read y files.read (users.read es opcional).

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { Client, Databases, Query, Storage, Users } from 'node-appwrite';

const DATABASE_ID = 'kataleya';
const BUCKET_ID = 'product_images';
const PAGE = 100;
const REPOSITORY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function fail(message) {
  console.error(message);
  process.exit(1);
}

const missing = ['APPWRITE_ENDPOINT', 'APPWRITE_PROJECT_ID', 'APPWRITE_API_KEY'].filter((name) => !process.env[name]);
if (missing.length > 0) fail(`Faltan variables de entorno: ${missing.join(', ')}`);

const destination = process.argv[2];
if (!destination) fail('Indica la carpeta donde guardar la copia');

const root = path.resolve(destination, new Date().toISOString().replace(/[:.]/g, '-'));
const fromRepository = path.relative(REPOSITORY, root);
if (!fromRepository.startsWith('..') && !path.isAbsolute(fromRepository)) {
  fail('La carpeta debe estar fuera del repositorio: la copia tiene datos personales');
}

const client = new Client()
  .setEndpoint(process.env.APPWRITE_ENDPOINT)
  .setProject(process.env.APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);
const databases = new Databases(client);
const storage = new Storage(client);
const users = new Users(client);

async function listAll(fetchPage) {
  const items = [];
  let total = 0;
  let cursor = null;
  for (;;) {
    const queries = [Query.limit(PAGE)];
    if (cursor) queries.push(Query.cursorAfter(cursor));
    const page = await fetchPage(queries);
    total = page.total;
    items.push(...page.items);
    if (page.items.length < PAGE) return { items, total };
    cursor = page.items[page.items.length - 1].$id;
  }
}

function digest(algorithm, bytes) {
  return createHash(algorithm).update(bytes).digest('hex');
}

async function save(relativePath, bytes) {
  const target = path.join(root, relativePath);
  await writeFile(target, bytes, { flag: 'wx' });
  const sha256 = digest('sha256', await readFile(target));
  if (sha256 !== digest('sha256', bytes)) throw new Error(`${relativePath} no se guardó bien`);
  return sha256;
}

function keepBigIntegers(_key, value) {
  return typeof value === 'bigint' ? JSON.rawJSON(value.toString()) : value;
}

function toJson(value) {
  return Buffer.from(JSON.stringify(value, keepBigIntegers, 2));
}

const problems = [];
const manifest = { createdAt: new Date().toISOString(), tables: {}, files: [], users: null };

await mkdir(path.join(root, 'tables'), { recursive: true });
await mkdir(path.join(root, 'files'));

const collections = await listAll(async (queries) => {
  const page = await databases.listCollections({ databaseId: DATABASE_ID, queries });
  return { items: page.collections, total: page.total };
});
if (collections.items.length !== collections.total) problems.push('no se leyeron todas las tablas');
await save('schema.json', toJson(collections.items));

for (const { $id: collectionId } of collections.items) {
  const { items, total } = await listAll(async (queries) => {
    const page = await databases.listDocuments({ databaseId: DATABASE_ID, collectionId, queries });
    return { items: page.documents, total: page.total };
  });
  if (items.length !== total) problems.push(`${collectionId}: ${items.length} filas de ${total}`);
  const sha256 = await save(`tables/${collectionId}.json`, toJson(items));
  manifest.tables[collectionId] = { rows: items.length, sha256 };
  console.log(`${collectionId}: ${items.length} filas`);
}

const files = await listAll(async (queries) => {
  const page = await storage.listFiles({ bucketId: BUCKET_ID, queries });
  return { items: page.files, total: page.total };
});
if (files.items.length !== files.total) problems.push(`fotos: ${files.items.length} de ${files.total}`);
await save('files.json', toJson(files.items));

for (const file of files.items) {
  const bytes = Buffer.from(await storage.getFileDownload({ bucketId: BUCKET_ID, fileId: file.$id }));
  if (bytes.length !== file.sizeOriginal || digest('md5', bytes) !== file.signature) {
    problems.push(`foto ${file.$id}: no coincide con el original`);
  }
  const sha256 = await save(`files/${file.$id}`, bytes);
  manifest.files.push({ id: file.$id, name: file.name, mimeType: file.mimeType, size: bytes.length, sha256 });
}
console.log(`fotos: ${manifest.files.length}`);

try {
  const accounts = await listAll(async (queries) => {
    const page = await users.list({ queries });
    return { items: page.users, total: page.total };
  });
  const profiles = accounts.items.map(({ $id, name, email, labels }) => ({ $id, name, email, labels }));
  await save('users.json', toJson(profiles));
  manifest.users = profiles.length;
  console.log(`usuarios: ${profiles.length}`);
} catch (error) {
  console.warn(`usuarios: no se copiaron (${error.message})`);
}

manifest.problems = problems;
await save('manifest.json', toJson(manifest));

console.log(`\nCopia guardada en ${root}`);
if (problems.length > 0) {
  console.error(`Copia INCOMPLETA:\n- ${problems.join('\n- ')}`);
  process.exitCode = 1;
} else {
  console.log('Copia completa y verificada');
}
