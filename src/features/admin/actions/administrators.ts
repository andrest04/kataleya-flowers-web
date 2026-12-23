'use server';

import { revalidatePath } from 'next/cache';

import {
  administratorIdSchema,
  type InviteAdministratorInput,
  inviteAdministratorSchema,
} from '@/features/admin/schemas/administrator';
import type { AdminActionFailure, AdminActionResult } from '@/features/admin/utils/auth';
import { failureFromUnknown, requireAdmin } from '@/features/admin/utils/auth';
import { administrators } from '@/lib/auth';
import {
  type AdministratorDirectory,
  AdministratorError,
  type AdministratorErrorCode,
  type InvitationDelivery,
} from '@/lib/auth/administrators';
import { buildRecoveryUrl } from '@/lib/auth/recoveryUrl';
import type { RateLimitPolicy } from '@/lib/rateLimit';
import { rateLimiter } from '@/lib/rateLimit';

const HOUR_MS = 60 * 60 * 1000;
const ACTOR_POLICY: RateLimitPolicy = { limit: 20, windowMs: HOUR_MS };
const RECIPIENT_POLICY: RateLimitPolicy = { limit: 3, windowMs: HOUR_MS };
const PAGE_PATH = '/admin/administradores';

const ERROR_MESSAGES: Record<Exclude<AdministratorErrorCode, 'FORBIDDEN'>, string> = {
  ALREADY_ACTIVE: 'Esta persona ya creó su contraseña. Si la olvidó, puede usar «¿Olvidaste tu contraseña?» al iniciar sesión.',
  DUPLICATE_EMAIL: 'Ya hay un administrador con este email. Revisa la lista o usa otro.',
  NOT_FOUND: 'Esta persona ya no tiene acceso. Actualiza la página para ver la lista al día.',
  OWN_ACCESS: 'No puedes quitarte el acceso. Pídeselo a otro administrador.',
};

const UNAVAILABLE: AdminActionFailure = {
  success: false,
  code: 'INTERNAL',
  error: 'La gestión de administradores no está disponible todavía.',
};

const RATE_LIMITED: AdminActionFailure = {
  success: false,
  code: 'VALIDATION',
  error: 'Se enviaron demasiadas invitaciones. Espera una hora e intenta de nuevo.',
};

const INVALID_ID: AdminActionFailure = {
  success: false,
  code: 'VALIDATION',
  error: ERROR_MESSAGES.NOT_FOUND,
};

function administratorFailure(error: unknown): AdminActionFailure {
  if (!(error instanceof AdministratorError)) return failureFromUnknown(error);
  if (error.code === 'FORBIDDEN') {
    return { success: false, code: 'FORBIDDEN', error: 'No tienes permisos para esta acción.' };
  }
  return { success: false, code: 'VALIDATION', error: ERROR_MESSAGES[error.code] };
}

async function isInvitationAllowed(actorId: string, recipient: string): Promise<boolean> {
  const actor = await rateLimiter.hit('invite-actor', actorId, ACTOR_POLICY);
  if (!actor.allowed) return false;
  return (await rateLimiter.hit('invite-recipient', recipient, RECIPIENT_POLICY)).allowed;
}

async function withDirectory<T>(
  work: (directory: AdministratorDirectory, actorId: string) => Promise<AdminActionResult<T>>,
): Promise<AdminActionResult<T>> {
  try {
    const { user } = await requireAdmin();
    if (!administrators) return UNAVAILABLE;
    return await work(administrators, user.id);
  } catch (error) {
    return administratorFailure(error);
  }
}

export async function inviteAdministrator(
  input: InviteAdministratorInput,
): Promise<AdminActionResult<InvitationDelivery>> {
  return withDirectory(async (directory, actorId) => {
    const parsed = inviteAdministratorSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        code: 'VALIDATION',
        error: parsed.error.issues.length > 1 ? 'Revisa los campos marcados.' : 'Revisa el campo marcado.',
        issues: parsed.error.issues,
      };
    }
    if (!(await isInvitationAllowed(actorId, parsed.data.email))) return RATE_LIMITED;

    const data = await directory.invite({ ...parsed.data, redirectUrl: buildRecoveryUrl() });
    revalidatePath(PAGE_PATH);
    return { success: true, data };
  });
}

export async function resendAdministratorInvitation(
  userId: string,
): Promise<AdminActionResult<InvitationDelivery>> {
  return withDirectory(async (directory, actorId) => {
    const id = administratorIdSchema.safeParse(userId);
    if (!id.success) return INVALID_ID;
    if (!(await isInvitationAllowed(actorId, id.data))) return RATE_LIMITED;

    return {
      success: true,
      data: await directory.resendInvitation({ userId: id.data, redirectUrl: buildRecoveryUrl() }),
    };
  });
}

export async function removeAdministratorAccess(userId: string): Promise<AdminActionResult> {
  return withDirectory(async (directory, actorId) => {
    const id = administratorIdSchema.safeParse(userId);
    if (!id.success) return INVALID_ID;

    await directory.removeAccess({ actorId, userId: id.data });
    revalidatePath(PAGE_PATH);
    return { success: true };
  });
}
