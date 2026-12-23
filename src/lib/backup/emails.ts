import type { BackupErrorCode } from './errors.ts';
import { KEPT_BACKUPS } from './retention.ts';
import type { BackupSummary } from './runBackup.ts';

export interface BackupEmail {
  subject: string;
  html: string;
}

const REASONS: Record<BackupErrorCode | 'UNKNOWN', string> = {
  CONFIGURATION: 'Falta o está mal una clave del respaldo en Vercel.',
  CORRUPT: 'Una copia anterior no se pudo leer.',
  DATABASE_SHAPE: 'La base de datos tiene una estructura que el respaldo no reconoce.',
  IN_PROGRESS: 'Ya había otro respaldo en marcha.',
  RESTORE: 'No se pudo comprobar la restauración.',
  STORAGE: 'Cloudflare R2 no aceptó o no devolvió bien los archivos.',
  TIMEOUT: 'Las fotos no terminaron de copiarse a tiempo. El próximo intento continúa donde quedó este.',
  UNKNOWN: 'Ocurrió un error inesperado. El detalle está en los registros de Vercel.',
};

const BYTES_PER_MEGABYTE = 1024 * 1024;

function layout(title: string, paragraphs: readonly string[]): string {
  return `<!doctype html>
<html lang="es"><body style="margin:0;padding:24px;background:#f7f3ee;font-family:Arial,sans-serif;color:#2b2b2b">
<div style="max-width:520px;margin:0 auto;padding:32px;background:#ffffff;border-radius:12px">
<p style="font-size:18px;font-weight:bold">${title}</p>
${paragraphs.map((paragraph) => `<p>${paragraph}</p>`).join('\n')}
<p style="font-size:14px">Kataleya Flowers</p>
</div></body></html>`;
}

export function backupSucceededEmail(summary: BackupSummary): BackupEmail {
  const megabytes = (summary.storedBytes / BYTES_PER_MEGABYTE).toFixed(1);
  const cleanup =
    summary.keptBackups === null
      ? 'No se pudieron limpiar las copias antiguas. La copia nueva está bien; revisa los registros de Vercel.'
      : `Copias guardadas: ${summary.keptBackups}. Se conservan al menos las últimas ${KEPT_BACKUPS}.`;
  return {
    subject: 'Respaldo semanal listo',
    html: layout('El respaldo semanal está completo y verificado.', [
      `Datos: ${summary.rows} registros de ${summary.tables} tablas.`,
      `Fotos: ${summary.photos} archivos, ${summary.copiedPhotos} copiados esta vez.`,
      `Tamaño: ${megabytes} MB, cifrado.`,
      cleanup,
      'No tienes que hacer nada.',
    ]),
  };
}

export function backupFailedEmail(reason: BackupErrorCode | 'UNKNOWN'): BackupEmail {
  return {
    subject: 'El respaldo semanal falló',
    html: layout('El respaldo de esta semana no se completó.', [
      REASONS[reason],
      'La web sigue funcionando y las copias anteriores no se tocaron. Conviene revisarlo antes del próximo domingo.',
    ]),
  };
}
