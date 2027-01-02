// Abre la web en esta computadora con los datos de ensayo de Neon, sin tocar la web publicada.
// Las variables de .env.rehearsal mandan sobre las de .env, que Next carga por su cuenta.
//
// Uso: bun scripts/rehearse.mjs   (Ctrl+C para detenerla)

import { parseEnv } from 'node:util';

Object.assign(process.env, parseEnv(await Bun.file('.env.rehearsal').text()));

const { port } = new URL(process.env.SITE_URL);
const next = Bun.spawn([process.execPath, '--bun', 'next', 'dev', '-p', port], {
  env: process.env,
  stdio: ['inherit', 'inherit', 'inherit'],
});
process.exitCode = await next.exited;
