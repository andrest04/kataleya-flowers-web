// Abre un respaldo descargado y lo restaura en una rama de Neon vacía. Compara todo al final.
//
// Uso:
//   node --env-file=<archivo> scripts/backup-restore.mjs <carpeta-del-respaldo> --identity=<clave>            # prueba
//   node --env-file=<archivo> scripts/backup-restore.mjs <carpeta-del-respaldo> --identity=<clave> --apply
//   ... --photos-bucket=<bucket>   # además devuelve las fotos a ese bucket
//
// La prueba descifra y comprueba todos los archivos, inserta los datos dentro de una transacción
// y la deshace. DATABASE_URL_UNPOOLED debe apuntar a una rama con las tablas creadas
// (migrate-neon.mjs --apply) y sin datos: si hay una sola fila, no toca nada.
// Para las fotos usa R2_ACCOUNT_ID, R2_ACCESS_KEY_ID y R2_SECRET_ACCESS_KEY. No reemplaza ni borra fotos.

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { decryptWith } from '../src/lib/backup/encryption.ts';
import { parseManifest, sha256 } from '../src/lib/backup/format.ts';
import { createObjectStore } from '../src/lib/backup/objectStore.ts';
import { restoreSnapshot } from '../src/lib/backup/restore.ts';
import { readPhotoBucket } from '../src/lib/backup/settings.ts';
import { countRows, unpackSnapshot } from '../src/lib/backup/snapshot.ts';
import { connectDirect, inTransaction } from './lib/neon-client.mjs';

const PARALLEL_PHOTOS = 6;

class DryRun extends Error {}

async function readIdentity(file) {
  const lines = (await readFile(file, 'utf8')).split(/\r?\n/).map((line) => line.trim());
  const identity = lines.find((line) => line.startsWith('AGE-SECRET-KEY-1'));
  if (!identity) throw new Error('El archivo de la clave no contiene una clave de recuperación');
  return identity;
}

async function eachPhoto(photos, work) {
  const pending = [...photos];
  await Promise.all(
    Array.from({ length: PARALLEL_PHOTOS }, async () => {
      for (let photo = pending.shift(); photo; photo = pending.shift()) await work(photo);
    }),
  );
}

async function restorePhotos(photos, open, store, apply) {
  const present = new Map((await store.list('')).map((object) => [object.key, object]));
  const counts = { same: 0, uploaded: 0 };
  const missing = [];
  await eachPhoto(photos, async (photo) => {
    const existing = present.get(photo.key);
    if (!existing) {
      missing.push(photo);
      return;
    }
    const md5 = createHash('md5').update(await open(photo)).digest('hex');
    if (existing.etag !== md5) throw new Error('El bucket ya tiene una foto distinta con el mismo nombre. No se subió ninguna');
    counts.same += 1;
  });
  if (apply) {
    await eachPhoto(missing, async (photo) => {
      const body = await open(photo);
      const headers = { 'Cache-Control': photo.cacheControl, 'Content-Type': photo.contentType };
      await store.put({ key: photo.key, body, sha256: photo.sha256, headers });
      if (sha256((await store.get(photo.key)).body) !== photo.sha256) throw new Error('Una foto no quedó igual al original');
      counts.uploaded += 1;
    });
  }
  return { ...counts, missing: missing.length };
}

let client;
try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      apply: { type: 'boolean', default: false },
      identity: { type: 'string' },
      'photos-bucket': { type: 'string' },
    },
  });
  const [folder] = positionals;
  if (!folder || !values.identity) throw new Error('Indica la carpeta del respaldo y --identity=<archivo de la clave>');

  const identity = await readIdentity(values.identity);
  const manifest = parseManifest(await readFile(path.join(folder, 'manifest.json')));

  async function open({ object, storedSha256 }) {
    const encrypted = await readFile(path.join(folder, object));
    if (sha256(encrypted) !== storedSha256) throw new Error(`Archivo dañado: ${object}`);
    return new Uint8Array(await decryptWith(identity, encrypted));
  }

  const snapshot = unpackSnapshot(await open(manifest.data));
  if (JSON.stringify(countRows(snapshot.tables)) !== JSON.stringify(manifest.tables)) {
    throw new Error('Los datos no coinciden con el resumen del respaldo');
  }
  await eachPhoto(manifest.photos, async (photo) => {
    if (sha256(await open(photo)) !== photo.sha256) throw new Error(`Foto dañada: ${photo.object}`);
  });
  console.log(`Respaldo ${manifest.id}: ${manifest.photos.length} fotos y todos los datos se abren bien`);

  client = await connectDirect();
  await inTransaction(client, async () => {
    await restoreSnapshot(client, snapshot);
    if (!values.apply) throw new DryRun();
  }).catch((error) => {
    if (!(error instanceof DryRun)) throw error;
  });
  for (const [table, rows] of Object.entries(manifest.tables)) console.log(`${table}: ${rows} filas iguales`);

  if (values['photos-bucket']) {
    const bucket = readPhotoBucket(process.env, values['photos-bucket']);
    const store = createObjectStore(bucket.bucketUrl, bucket.credentials);
    const { missing, same, uploaded } = await restorePhotos(manifest.photos, open, store, values.apply);
    console.log(`fotos: ${same} ya estaban, ${values.apply ? `${uploaded} subidas` : `${missing} por subir`}`);
  }
  console.log(values.apply ? '\nRestaurado y comparado' : '\nPrueba correcta: no se guardó nada (agrega --apply)');
} catch (error) {
  console.error(`No se completó la restauración: ${error.message}`);
  process.exitCode = 1;
} finally {
  await client?.end();
}
