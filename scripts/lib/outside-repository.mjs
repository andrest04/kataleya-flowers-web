import { existsSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPOSITORY = realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'));

export function resolveOutsideRepository(input) {
  const target = path.resolve(input);
  let existing = target;
  while (!existsSync(existing)) existing = path.dirname(existing);
  const real = path.join(realpathSync(existing), path.relative(existing, target));
  const relative = path.relative(REPOSITORY, real);
  const isInside = relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
  if (isInside) throw new Error('Elige una carpeta fuera del proyecto: el repositorio es público');
  return target;
}
