import { FieldError } from '@/components/ui/FieldError';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';

interface InviteFieldProps {
  id: string;
  name: 'name' | 'email';
  label: string;
  type: 'text' | 'email';
  value: string;
  error?: string;
  onChange: (value: string) => void;
}

export default function InviteField({ error, id, label, name, onChange, type, value }: InviteFieldProps) {
  const errorId = `${id}-error`;
  return (
    <FormField htmlFor={id} label={label} required>
      <Input
        id={id}
        name={name}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
        aria-required="true"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="h-11 bg-(--color-cream) text-base md:text-sm"
      />
      <FieldError id={errorId} message={error} />
    </FormField>
  );
}
