import { notFound } from 'next/navigation';

import AdministratorsPanel from '@/features/admin/components/AdministratorsPanel';
import { getAdministrators } from '@/features/admin/queries/administrators';

export const metadata = { title: 'Administradores' };

export default async function AdministradoresPage() {
  const overview = await getAdministrators();
  if (!overview) notFound();

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-(--color-dark)">Administradores</h1>
        <p className="mt-1 max-w-prose text-sm text-(--color-muted)">
          Pueden cambiar todo el contenido del sitio, ver los reclamos e invitar a otras personas.
        </p>
      </div>
      <AdministratorsPanel {...overview} />
    </div>
  );
}
