// Crea la clave de recuperación de los respaldos en un archivo fuera del proyecto.
// Muestra solo la parte pública, que va en la variable BACKUP_AGE_RECIPIENT.
//
// Uso:
//   node scripts/backup-keygen.mjs <archivo-nuevo>
//
// Guarda ese archivo en dos lugares seguros. Sin él, los respaldos no se pueden abrir.
// Nunca lo subas a GitHub, a Vercel ni a Cloudflare.

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { generateX25519Identity, identityToRecipient } from 'age-encryption';

import { resolveOutsideRepository } from './lib/outside-repository.mjs';

try {
  if (!process.argv[2]) throw new Error('Indica dónde guardar la clave, por ejemplo C:/Users/tu-usuario/kataleya-clave-respaldo.txt');
  const file = resolveOutsideRepository(process.argv[2]);
  const identity = await generateX25519Identity();
  const recipient = await identityToRecipient(identity);

  await mkdir(path.dirname(file), { recursive: true });
  const content = [
    '# Clave de recuperación de los respaldos de Kataleya Flowers',
    `# Creada: ${new Date().toISOString()}`,
    `# public key: ${recipient}`,
    identity,
    '',
  ].join('\n');
  await writeFile(file, content, { flag: 'wx', mode: 0o600 }).catch((error) => {
    throw error.code === 'EEXIST' ? new Error('Ese archivo ya existe y no se reemplaza: podría ser tu clave actual') : error;
  });

  console.log(`Clave guardada en ${file}`);
  console.log('Cópiala a otro lugar seguro. Sin ella no se pueden abrir los respaldos.');
  console.log(`\nBACKUP_AGE_RECIPIENT=${recipient}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
