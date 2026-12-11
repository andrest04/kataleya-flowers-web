// Copia las imágenes de category_images y content_images al bucket product_images
// (con el mismo ID de archivo) y cambia las URLs guardadas en la base de datos.
// No borra ningún archivo ni bucket.
//
// Uso:
//   node --env-file=.env scripts/unify-buckets.mjs           # solo muestra qué haría
//   node --env-file=.env scripts/unify-buckets.mjs --apply   # lo hace
//
// Necesita APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID y APPWRITE_API_KEY. La clave necesita
// los permisos files.read, files.write, buckets.read, collections.read,
// documents.read y documents.write.

import { AppwriteException, Client, Databases, Query, Storage } from 'node-appwrite';
import { InputFile } from 'node-appwrite/file';

const DATABASE_ID = 'kataleya';
const TARGET_BUCKET = 'product_images';
const SOURCE_BUCKETS = ['category_images', 'content_images'];
const PAGE = 100;

const missing = ['APPWRITE_ENDPOINT', 'APPWRITE_PROJECT_ID', 'APPWRITE_API_KEY'].filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(`Faltan variables de entorno: ${missing.join(', ')}`);
  process.exit(1);
}

const apply = process.argv.includes('--apply');
const client = new Client()
  .setEndpoint(process.env.APPWRITE_ENDPOINT)
  .setProject(process.env.APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);
const storage = new Storage(client);
const databases = new Databases(client);

console.log(apply ? 'modo: aplicar cambios' : 'modo: prueba (agrega --apply para hacer los cambios)');

async function listAll(fetchPage) {
  const items = [];
  let cursor = null;
  for (;;) {
    const queries = [Query.limit(PAGE)];
    if (cursor) queries.push(Query.cursorAfter(cursor));
    const page = await fetchPage(queries);
    items.push(...page);
    if (page.length < PAGE) return items;
    cursor = page[page.length - 1].$id;
  }
}

async function findFile(bucketId, fileId) {
  try {
    return await storage.getFile({ bucketId, fileId });
  } catch (error) {
    if (error instanceof AppwriteException && error.code === 404) return null;
    throw error;
  }
}

function isSameCompleteFile(source, copy) {
  return (
    copy !== null &&
    copy.chunksUploaded === copy.chunksTotal &&
    copy.sizeOriginal === source.sizeOriginal &&
    copy.signature === source.signature
  );
}

function extensionOf(name) {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

// 1. Copiar archivos
const target = await storage.getBucket({ bucketId: TARGET_BUCKET });
const allowed = target.allowedFileExtensions.map((ext) => ext.toLowerCase());
let problems = 0;
let copied = 0;
let alreadyThere = 0;

for (const sourceBucket of SOURCE_BUCKETS) {
  const files = await listAll(async (queries) => (await storage.listFiles({ bucketId: sourceBucket, queries })).files);
  console.log(`\n${sourceBucket}: ${files.length} archivos`);

  for (const file of files) {
    const label = `${sourceBucket}/${file.$id} (${file.name})`;
    const existing = await findFile(TARGET_BUCKET, file.$id);
    if (existing) {
      if (isSameCompleteFile(file, existing)) {
        alreadyThere += 1;
        console.log(`  = ${label} ya está en ${TARGET_BUCKET}`);
      } else {
        problems += 1;
        console.warn(
          `  ! ${label}: en ${TARGET_BUCKET} hay un archivo incompleto o distinto con ese ID. Bórralo de ${TARGET_BUCKET} y vuelve a correr el script`,
        );
      }
      continue;
    }
    if (allowed.length > 0 && !allowed.includes(extensionOf(file.name))) {
      problems += 1;
      console.warn(`  ! ${label}: ${TARGET_BUCKET} no acepta la extensión .${extensionOf(file.name)}`);
      continue;
    }
    if (target.maximumFileSize && file.sizeOriginal > target.maximumFileSize) {
      problems += 1;
      console.warn(`  ! ${label}: pesa más que el máximo de ${TARGET_BUCKET}`);
      continue;
    }
    if (!apply) {
      console.log(`  + ${label} se copiaría`);
      continue;
    }
    const bytes = await storage.getFileDownload({ bucketId: sourceBucket, fileId: file.$id });
    await storage.createFile({
      bucketId: TARGET_BUCKET,
      fileId: file.$id,
      file: InputFile.fromBuffer(new Uint8Array(bytes), file.name),
      permissions: file.$permissions,
    });
    if (!isSameCompleteFile(file, await findFile(TARGET_BUCKET, file.$id))) {
      problems += 1;
      console.warn(`  ! ${label}: la copia en ${TARGET_BUCKET} no coincide con el original`);
      continue;
    }
    copied += 1;
    console.log(`  + ${label} copiado`);
  }
}

if (problems > 0) {
  console.error(`\n${problems} archivo(s) con problemas. No cambio la base de datos hasta resolverlos.`);
  process.exit(1);
}

// 2. Cambiar las URLs en la base de datos
const PATTERN = new RegExp(`/storage/buckets/(${SOURCE_BUCKETS.join('|')})/files/`, 'g');
const REPLACEMENT = `/storage/buckets/${TARGET_BUCKET}/files/`;

function rewrite(value) {
  if (typeof value === 'string') return value.replace(PATTERN, REPLACEMENT);
  if (Array.isArray(value)) return value.map((item) => (typeof item === 'string' ? item.replace(PATTERN, REPLACEMENT) : item));
  return value;
}

const collections = await listAll(
  async (queries) => (await databases.listCollections({ databaseId: DATABASE_ID, queries })).collections,
);
let changedDocs = 0;

for (const collection of collections) {
  const docs = await listAll(
    async (queries) => (await databases.listDocuments({ databaseId: DATABASE_ID, collectionId: collection.$id, queries })).documents,
  );
  for (const doc of docs) {
    const data = {};
    for (const [key, value] of Object.entries(doc)) {
      if (key.startsWith('$')) continue;
      const next = rewrite(value);
      if (JSON.stringify(next) !== JSON.stringify(value)) data[key] = next;
    }
    if (Object.keys(data).length === 0) continue;
    changedDocs += 1;
    console.log(`  ~ ${collection.$id}/${doc.$id}: ${Object.keys(data).join(', ')}`);
    if (apply) {
      await databases.updateDocument({ databaseId: DATABASE_ID, collectionId: collection.$id, documentId: doc.$id, data });
    }
  }
}

console.log(
  `\nListo. Archivos copiados: ${copied}, ya estaban: ${alreadyThere}. Filas ${apply ? 'actualizadas' : 'por actualizar'}: ${changedDocs}.`,
);
console.log(
  apply
    ? 'Después de desplegar, vuelve a correrlo con --apply antes de borrar los buckets viejos.'
    : 'No cambié nada. Vuelve a correrlo con --apply.',
);
