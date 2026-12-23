import type { AdministratorStatus } from '@/lib/auth/administrators';

const STATUS: Record<AdministratorStatus, { label: string; className: string }> = {
  active: {
    label: 'Activo',
    className:
      'border-[color-mix(in_srgb,var(--color-accent)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-accent)_14%,var(--color-white))]',
  },
  pending: {
    label: 'Invitación pendiente',
    className:
      'border-[color-mix(in_srgb,var(--color-secondary)_50%,transparent)] bg-[color-mix(in_srgb,var(--color-secondary)_18%,var(--color-white))]',
  },
};

export default function StatusBadge({ status }: { status: AdministratorStatus }) {
  const { className, label } = STATUS[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-(--color-dark) ${className}`}
    >
      {label}
    </span>
  );
}
