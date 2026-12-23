import { requireAdmin } from '@/features/admin/utils/auth';
import { administrators } from '@/lib/auth';
import type { Administrator } from '@/lib/auth/administrators';

export interface AdministratorsOverview {
  currentUserId: string;
  administrators: Administrator[];
}

export async function getAdministrators(): Promise<AdministratorsOverview | null> {
  const { user } = await requireAdmin();
  if (!administrators) return null;
  return { currentUserId: user.id, administrators: await administrators.list() };
}
