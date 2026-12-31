import type { ChangeEvent } from 'react';

import { FieldError } from '@/components/ui/FieldError';
import PasswordInput from '@/components/ui/PasswordInput';

interface RecoveryFieldProps {
  id: string;
  label: string;
  type: 'email' | 'password';
  autoComplete: 'email' | 'new-password';
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  describedBy?: string;
}

export default function RecoveryField({
  id,
  label,
  type,
  autoComplete,
  value,
  onChange,
  error,
  hint,
  describedBy,
}: RecoveryFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const descriptionIds = [hintId, describedBy, errorId].filter(Boolean).join(' ') || undefined;

  const inputProps = {
    id,
    name: id,
    value,
    onChange: (event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value),
    required: true,
    'aria-required': true,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': descriptionIds,
    autoComplete,
    className: 'w-full px-3 py-2.5 rounded-lg text-base md:text-sm outline-none transition-shadow focus:ring-2',
    style: {
      border: '1px solid var(--color-border)',
      background: 'var(--color-cream)',
      color: 'var(--color-dark)',
    },
  };

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium mb-1.5"
        style={{ color: 'var(--color-dark)' }}
      >
        {label}
      </label>
      {hint && (
        <p id={hintId} className="mb-1.5 text-xs" style={{ color: 'var(--color-muted)' }}>
          {hint}
        </p>
      )}
      {type === 'password' ? (
        <PasswordInput {...inputProps} />
      ) : (
        <input {...inputProps} type={type} spellCheck={false} />
      )}
      <FieldError id={errorId} message={error} />
    </div>
  );
}
