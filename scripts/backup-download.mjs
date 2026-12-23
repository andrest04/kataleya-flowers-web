// Descarga un respaldo completo de Cloudflare R2 a una carpeta fuera del proyecto y lo verifica.
// Los archivos quedan cifrados: para abrirlos hace falta la clave de recuperación.
//
// Uso:
//   node --env-file=.env scripts/backup-download.mjs <carpeta>              # el más reciente
//   node --env-file=.env scripts/backup-download.mjs <carpeta> --list       # solo muestra los que hay
//   node --env-file=.env scripts/backup-download.mjs <carpeta> --id=<id>    # uno concreto
//
// Necesita R2_ACCOUNT_ID, R2_BACKUP_ACCESS_KEY_ID y R2_BACKUP_SECRET_ACCESS_KEY.
// Se puede repetir: lo que ya está descargado y sano no se vuelve a bajar.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { MANIFEST_PREFIX, parseManifest, sha256 } from '../src/lib/backup/format.ts';
import { createObjectStore } from '../src/lib/backup/objectStore.ts';
import { readBackupBucket } from '../src/lib/backup/settings.ts';
import { resolveOutsideRepository } from './lib/outside-repository.mjs';

const PARALLEL_FILES = 6;

async function isAlreadyHere(file, expected) {
  try {
    return sha256(await readFile(file)) === expected;
  } catch {
    return false;
  }
}

try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { id: { type: 'string' }, list: { type: 'boolean', default: false } },
  });
  if (!positionals[0]) throw new Error('Indica la carpeta donde guardar el respaldo');
  const root = resolveOutsideRepository(positionals[0]);

  const bucket = readBackupBucket(process.env);
  const store = createObjectStore(bucket.bucketUrl, bucket.credentials);
  const ids = (await store.list(MANIFEST_PREFIX)).map(({ key }) => path.posix.basename(key, '.json')).sort();
  if (ids.length === 0) throw new Error('Todavía no hay ningún respaldo completo');

  if (values.list) {
    console.log(ids.join('\n'));
  } else {
    const id = values.id ?? ids.at(-1);
    if (!ids.includes(id)) throw new Error('No existe un respaldo completo con ese id');

    const manifestBytes = (await store.get(`${MANIFEST_PREFIX}${id}.json`)).body;
    const manifest = parseManifest(manifestBytes);
    const folder = path.join(root, id);
    const pending = [manifest.data, ...manifest.photos];
    const total = pending.length;
    let bytes = 0;

    await Promise.all(
      Array.from({ length: PARALLEL_FILES }, async () => {
        for (let item = pending.shift(); item; item = pending.shift()) {
          const file = path.join(folder, item.object);
          bytes += item.storedSize;
          if (await isAlreadyHere(file, item.storedSha256)) continue;
          const { body } = await store.get(item.object);
          if (sha256(body) !== item.storedSha256) throw new Error(`Archivo dañado en Cloudflare: ${item.object}`);
          await mkdir(path.dirname(file), { recursive: true });
          await writeFile(file, body);
          if (!(await isAlreadyHere(file, item.storedSha256))) throw new Error(`No se guardó bien: ${item.object}`);
        }
      }),
    );
    await writeFile(path.join(folder, 'manifest.json'), manifestBytes);

    console.log(`Respaldo ${id} descargado y verificado: ${total} archivos, ${(bytes / 1024 / 1024).toFixed(1)} MB`);
    console.log(folder);
  }
} catch (error) {
  console.error(`No se completó la descarga: ${error.message}`);
  process.exitCode = 1;
}
