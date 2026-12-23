// Crea un administrador en Neon sin contraseña y le envía por correo el enlace para crearla.
// Sirve para el primer administrador, cuando todavía nadie puede entrar al panel. Los demás
// se invitan desde /admin/administradores.
//
// Uso:
//   node --env-file=.env scripts/create-admin.mjs --email=ana@dominio.com --name="Ana Pérez"           # prueba
//   node --env-file=.env scripts/create-admin.mjs --email=ana@dominio.com --name="Ana Pérez" --apply
//
// Necesita DATABASE_URL_UNPOOLED, BETTER_AUTH_SECRET, RESEND_API_KEY, RESEND_FROM_EMAIL y SITE_URL.
// Nunca muestra el enlace. Si el correo no sale, repite el comando: si la persona aún no creó
// su contraseña, recibe un enlace nuevo.

import { parseArgs } from 'node:util';

import pg from 'pg';
import { Resend } from 'resend';
import { z } from 'zod';

import { createAdministratorDirectory } from '../src/lib/auth/neon/administratorDirectory.ts';
import { createBetterAuth } from '../src/lib/auth/neon/betterAuth.ts';
import { readAuthSecret } from '../src/lib/auth/neon/secret.ts';
import { withVerifiedTls } from '../src/lib/database/neon/connection.ts';
import { fail } from './lib/neon-client.mjs';

const RESET_PATH = '/restablecer-contrasena';

const { values } = parseArgs({
  options: { email: { type: 'string' }, name: { type: 'string' }, apply: { type: 'boolean', default: false } },
});
const input = z
  .object({ email: z.string().trim().toLowerCase().pipe(z.email()), name: z.string().trim().min(1).max(80) })
  .safeParse(values);
if (!input.success) fail('Indica --email con un correo válido y --name con el nombre');

const missing = ['DATABASE_URL_UNPOOLED', 'RESEND_API_KEY', 'RESEND_FROM_EMAIL', 'SITE_URL'].filter(
  (name) => !process.env[name]?.trim(),
);
if (missing.length > 0) fail(`Faltan variables de entorno: ${missing.join(', ')}`);

let secret;
let siteOrigin;
try {
  secret = readAuthSecret(process.env);
  siteOrigin = new URL(process.env.SITE_URL).origin;
} catch (error) {
  fail(error.message);
}

const resend = new Resend(process.env.RESEND_API_KEY);
async function sendEmail(to, { html, subject }) {
  const { error } = await resend.emails.send({ from: process.env.RESEND_FROM_EMAIL, to: [to], subject, html });
  return !error;
}

const pool = new pg.Pool({ connectionString: withVerifiedTls(process.env.DATABASE_URL_UNPOOLED), max: 2 });
const auth = createBetterAuth({ baseURL: siteOrigin, pool, secret });
const directory = createAdministratorDirectory({ auth, pool, sendEmail });
const redirectUrl = `${siteOrigin}${RESET_PATH}`;

try {
  const { email, name } = input.data;
  const existing = (await directory.list()).find((administrator) => administrator.email === email);
  if (existing?.status === 'active') {
    console.log('Esa persona ya es administradora y tiene contraseña. No hay nada que hacer.');
  } else if (!values.apply) {
    console.log(existing ? 'Se reenviaría la invitación' : 'Se crearía el administrador y se le enviaría la invitación');
    console.log(`El enlace llevaría a ${redirectUrl}. Agrega --apply para hacerlo.`);
  } else {
    const { emailSent } = existing
      ? await directory.resendInvitation({ userId: existing.id, redirectUrl })
      : await directory.invite({ email, name, redirectUrl });
    if (emailSent) console.log('Invitación enviada. El enlace vence en 48 horas.');
    else {
      console.error('El administrador quedó creado, pero el correo no salió. Revisa RESEND_* y repite el comando.');
      process.exitCode = 1;
    }
  }
} catch (error) {
  console.error(`No se pudo completar: ${error.code ?? error.name}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
