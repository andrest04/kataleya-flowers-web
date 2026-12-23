import { z } from 'zod';

const EMAIL_MESSAGE = 'Escribe un email válido, por ejemplo nombre@dominio.com.';

export const inviteAdministratorSchema = z.object({
  name: z.string().trim().min(1, 'Escribe el nombre de la persona.').max(80, 'Usa un nombre de hasta 80 caracteres.'),
  email: z.string().trim().toLowerCase().max(254, EMAIL_MESSAGE).pipe(z.email(EMAIL_MESSAGE)),
});

export const administratorIdSchema = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,35}$/);

export type InviteAdministratorInput = z.input<typeof inviteAdministratorSchema>;
