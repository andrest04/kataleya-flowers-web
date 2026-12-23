// Abre la web en esta computadora con los datos de ensayo de Neon, sin tocar la web publicada.
// Las variables de .env.rehearsal mandan sobre las de .env, que Next carga por su cuenta.
//
// Uso: node scripts/rehearse.mjs   (Ctrl+C para detenerla)

import { spawn } from 'node:child_process';

process.loadEnvFile('.env.rehearsal');

const { port } = new URL(process.env.SITE_URL);
const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '-p', port], { stdio: 'inherit' });
next.on('exit', (code) => {
  process.exitCode = code ?? 0;
});
