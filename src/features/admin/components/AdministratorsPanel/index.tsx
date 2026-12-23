'use client';

import { useRef, useState } from 'react';
import { toast } from 'sonner';

import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { removeAdministratorAccess, resendAdministratorInvitation } from '@/features/admin/actions/administrators';
import type { Administrator, AdministratorStatus } from '@/lib/auth/administrators';

import AdministratorRow from './AdministratorRow';
import InviteForm from './InviteForm';

const CONNECTION_ERROR = 'No se pudo completar. Revisa tu conexión e intenta de nuevo.';

const REMOVAL_EFFECT: Record<AdministratorStatus, string> = {
  active: 'Se cerrará su sesión de inmediato y no podrá volver a entrar, salvo que le envíes otra invitación.',
  pending: 'El enlace de su invitación dejará de servir. Si cambias de idea, tendrás que enviarle otra.',
};

interface AdministratorsPanelProps {
  administrators: Administrator[];
  currentUserId: string;
}

export default function AdministratorsPanel({ administrators, currentUserId }: AdministratorsPanelProps) {
  const listHeadingRef = useRef<HTMLHeadingElement>(null);
  const [pendingRemoval, setPendingRemoval] = useState<Administrator | null>(null);
  const [removing, setRemoving] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);

  async function handleResend({ email, id }: Administrator) {
    if (resendingId) return;
    setResendingId(id);
    try {
      const result = await resendAdministratorInvitation(id);
      if (!result.success) toast.error(result.error);
      else if (result.data?.emailSent) toast.success(`Invitación enviada a ${email}. El enlace anterior ya no sirve.`);
      else toast.error('El correo no salió. Espera unos minutos y vuelve a reenviar la invitación.');
    } catch {
      toast.error(CONNECTION_ERROR);
    } finally {
      setResendingId(null);
    }
  }

  async function handleRemove() {
    if (!pendingRemoval) return;
    setRemoving(true);
    try {
      const result = await removeAdministratorAccess(pendingRemoval.id);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(`${pendingRemoval.name} ya no tiene acceso al panel.`);
      setPendingRemoval(null);
      listHeadingRef.current?.focus();
    } catch {
      toast.error(CONNECTION_ERROR);
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="administrators-heading" className="space-y-3">
        <h2
          id="administrators-heading"
          ref={listHeadingRef}
          tabIndex={-1}
          className="text-base font-semibold text-(--color-dark) outline-none"
        >
          Personas con acceso
        </h2>
        <ul className="space-y-3">
          {administrators.map((administrator) => (
            <AdministratorRow
              key={administrator.id}
              administrator={administrator}
              isCurrentUser={administrator.id === currentUserId}
              resending={resendingId === administrator.id}
              onResend={() => void handleResend(administrator)}
              onRemove={() => setPendingRemoval(administrator)}
            />
          ))}
        </ul>
        {administrators.length === 1 && (
          <p className="max-w-prose text-sm text-(--color-muted)">
            Eres la única persona con acceso. Invita a alguien más para no depender de una sola cuenta.
          </p>
        )}
      </section>
      <InviteForm />
      <ConfirmDialog
        open={pendingRemoval !== null}
        title={pendingRemoval ? `¿Quitar el acceso a ${pendingRemoval.name}?` : ''}
        description={REMOVAL_EFFECT[pendingRemoval?.status ?? 'active']}
        confirmLabel="Quitar acceso"
        loadingLabel="Quitando…"
        loading={removing}
        onOpenChange={(open) => {
          if (!open && !removing) setPendingRemoval(null);
        }}
        onConfirm={() => void handleRemove()}
      />
    </div>
  );
}
