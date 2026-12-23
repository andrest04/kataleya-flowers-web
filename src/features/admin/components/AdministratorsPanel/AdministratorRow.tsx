import Button from '@/components/ui/Button';
import type { Administrator } from '@/lib/auth/administrators';

import StatusBadge from './StatusBadge';

const ACTION_CLASS = 'h-11 hover:bg-(--color-surface)';

interface AdministratorRowProps {
  administrator: Administrator;
  isCurrentUser: boolean;
  resending: boolean;
  onResend: () => void;
  onRemove: () => void;
}

export default function AdministratorRow({
  administrator: { email, name, status },
  isCurrentUser,
  onRemove,
  onResend,
  resending,
}: AdministratorRowProps) {
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-(--color-border) bg-(--color-white) p-4 lg:flex-row lg:items-center">
      <div className="min-w-0 flex-1">
        <p className="font-medium break-words text-(--color-dark)">
          {name}
          {isCurrentUser && <span className="font-normal text-(--color-muted)"> (tú)</span>}
        </p>
        <p className="text-sm wrap-anywhere text-(--color-muted)">{email}</p>
      </div>
      <div className="lg:w-44">
        <StatusBadge status={status} />
      </div>
      {isCurrentUser ? (
        <div className="hidden lg:block lg:w-80" />
      ) : (
        <div className="-mx-3 -mb-2 flex flex-wrap gap-1 lg:m-0 lg:w-80 lg:justify-end">
          {status === 'pending' && (
            <Button
              variant="ghost"
              size="sm"
              className={`${ACTION_CLASS} hover:text-(--color-dark)`}
              loading={resending}
              onClick={onResend}
              aria-label={`Reenviar invitación a ${name}`}
            >
              Reenviar invitación
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className={`${ACTION_CLASS} text-(--color-primary) hover:text-(--color-primary)`}
            onClick={onRemove}
            aria-label={`Quitar acceso a ${name}`}
          >
            Quitar acceso
          </Button>
        </div>
      )}
    </li>
  );
}
