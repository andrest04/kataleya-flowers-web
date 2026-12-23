import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AdministratorError } from '@/lib/auth/administrators';

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  hit: vi.fn(),
  revalidatePath: vi.fn(),
  directory: { list: vi.fn(), invite: vi.fn(), resendInvitation: vi.fn(), removeAccess: vi.fn() },
  available: true,
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/rateLimit', () => ({ rateLimiter: { hit: mocks.hit } }));
vi.mock('@/lib/auth', async () => ({
  AuthError: (await import('@/lib/auth/errors')).AuthError,
  auth: { requireAdmin: mocks.requireAdmin },
  get administrators() {
    return mocks.available ? mocks.directory : null;
  },
}));

const { inviteAdministrator, removeAdministratorAccess, resendAdministratorInvitation } = await import(
  './administrators'
);
const { getAdministrators } = await import('../queries/administrators');

const INVITATION = { name: ' Ana ', email: ' Ana@Example.com ' };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.available = true;
  mocks.requireAdmin.mockResolvedValue({ id: 'admin-1', email: 'admin@example.com' });
  mocks.hit.mockResolvedValue({ allowed: true, count: 1 });
});

describe('administrator actions', () => {
  it('normalizes the invitation and reports an undelivered email', async () => {
    mocks.directory.invite.mockResolvedValue({ emailSent: false });
    expect(await inviteAdministrator(INVITATION)).toEqual({ success: true, data: { emailSent: false } });
    expect(mocks.directory.invite).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Ana', email: 'ana@example.com' }),
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/administradores');
  });

  it('returns field issues before reaching the directory', async () => {
    const result = await inviteAdministrator({ name: '', email: 'ana' });
    expect(result).toMatchObject({ success: false, code: 'VALIDATION', error: 'Revisa los campos marcados.' });
    expect(mocks.hit).not.toHaveBeenCalled();
    expect(mocks.directory.invite).not.toHaveBeenCalled();
  });

  it('stops invitations over the limit or when the limiter fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mocks.hit.mockResolvedValueOnce({ allowed: true, count: 1 }).mockResolvedValueOnce({ allowed: false, count: 4 });
    expect(await inviteAdministrator(INVITATION)).toMatchObject({ success: false, code: 'VALIDATION' });
    mocks.hit.mockRejectedValue(new Error('down'));
    expect(await resendAdministratorInvitation('user-1')).toMatchObject({ success: false, code: 'INTERNAL' });
    expect(mocks.directory.invite).not.toHaveBeenCalled();
    expect(mocks.directory.resendInvitation).not.toHaveBeenCalled();
  });

  it('explains directory refusals', async () => {
    mocks.directory.invite.mockRejectedValue(new AdministratorError('DUPLICATE_EMAIL'));
    expect(await inviteAdministrator(INVITATION)).toMatchObject({
      success: false,
      error: expect.stringContaining('Ya hay un administrador') as string,
    });
    mocks.directory.removeAccess.mockRejectedValue(new AdministratorError('OWN_ACCESS'));
    expect(await removeAdministratorAccess('admin-1')).toMatchObject({ success: false, code: 'VALIDATION' });
    mocks.directory.removeAccess.mockRejectedValue(new AdministratorError('FORBIDDEN'));
    expect(await removeAdministratorAccess('user-1')).toMatchObject({ success: false, code: 'FORBIDDEN' });
  });

  it('takes the actor from the session, never from the caller', async () => {
    expect(await removeAdministratorAccess('user-1')).toEqual({ success: true });
    expect(mocks.directory.removeAccess).toHaveBeenCalledWith({ actorId: 'admin-1', userId: 'user-1' });
    expect(await removeAdministratorAccess("x' OR 1=1")).toMatchObject({ success: false });
    expect(mocks.directory.removeAccess).toHaveBeenCalledOnce();
  });

  it('refuses everything while Appwrite is the provider', async () => {
    mocks.available = false;
    const unavailable = { success: false, code: 'INTERNAL' };
    expect(await inviteAdministrator(INVITATION)).toMatchObject(unavailable);
    expect(await resendAdministratorInvitation('user-1')).toMatchObject(unavailable);
    expect(await removeAdministratorAccess('user-1')).toMatchObject(unavailable);
    expect(await getAdministrators()).toBeNull();
  });
});

describe('getAdministrators', () => {
  it('checks the admin before listing', async () => {
    mocks.requireAdmin.mockRejectedValue(new Error('no'));
    await expect(getAdministrators()).rejects.toThrow('no');
    expect(mocks.directory.list).not.toHaveBeenCalled();
  });
});
