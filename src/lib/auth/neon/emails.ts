import { INVITATION_LINK_HOURS, RECOVERY_LINK_HOURS } from './passwordLink.ts';

export interface PasswordEmail {
  subject: string;
  html: string;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ESCAPES[character]);
}

function layout({ action, body, name, note, url }: Record<'action' | 'body' | 'name' | 'note' | 'url', string>): string {
  return `<!doctype html>
<html lang="es"><body style="margin:0;padding:24px;background:#f7f3ee;font-family:Arial,sans-serif;color:#2b2b2b">
<div style="max-width:520px;margin:0 auto;padding:32px;background:#ffffff;border-radius:12px">
<p>Hola, ${escapeHtml(name)}:</p>
<p>${body}</p>
<p style="margin:28px 0"><a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 22px;background:#c0392b;color:#ffffff;border-radius:6px;text-decoration:none;font-weight:bold">${action}</a></p>
<p style="font-size:14px">${note}</p>
<p style="font-size:14px">Kataleya Flowers</p>
</div></body></html>`;
}

export function invitationEmail(name: string, url: string): PasswordEmail {
  return {
    subject: 'Tu acceso al panel de Kataleya Flowers',
    html: layout({
      name,
      url,
      action: 'Crear contraseña',
      body: 'Te dieron acceso al panel de administración de Kataleya Flowers. Crea tu contraseña para entrar.',
      note: `El enlace vence en ${INVITATION_LINK_HOURS} horas y se usa una sola vez. Si no esperabas este correo, ignóralo.`,
    }),
  };
}

export function recoveryEmail(name: string, url: string): PasswordEmail {
  return {
    subject: 'Restablece tu contraseña de Kataleya Flowers',
    html: layout({
      name,
      url,
      action: 'Cambiar contraseña',
      body: 'Recibimos una solicitud para cambiar la contraseña de tu cuenta de administrador.',
      note: `El enlace vence en ${RECOVERY_LINK_HOURS} hora y se usa una sola vez. Si no lo pediste, ignora este correo: tu contraseña no cambia.`,
    }),
  };
}
