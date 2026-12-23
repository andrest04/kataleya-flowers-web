import { Decrypter, Encrypter } from 'age-encryption';

import { BackupError } from './errors.ts';

const RECIPIENT = /^age1[02-9ac-hj-np-z]{58}$/;

export function isBackupRecipient(value: string): boolean {
  return RECIPIENT.test(value);
}

export async function encryptFor(recipient: string, content: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  const encrypter = new Encrypter();
  encrypter.addRecipient(recipient);
  return new Uint8Array(await encrypter.encrypt(content));
}

export async function decryptWith(identity: string, content: Uint8Array): Promise<Uint8Array> {
  const decrypter = new Decrypter();
  decrypter.addIdentity(identity);
  try {
    return await decrypter.decrypt(content);
  } catch {
    throw new BackupError('CORRUPT', 'No se puede abrir el archivo: la clave no es la correcta o está dañado.');
  }
}
