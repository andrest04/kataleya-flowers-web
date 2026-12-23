import 'server-only';

import { type R2Settings, readR2Settings } from './r2Settings';

export function getR2Config(): R2Settings {
  return readR2Settings(process.env);
}
