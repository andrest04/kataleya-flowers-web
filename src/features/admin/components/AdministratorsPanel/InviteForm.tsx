'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import Button from '@/components/ui/Button';
import { FormError } from '@/components/ui/FormField';
import { inviteAdministrator } from '@/features/admin/actions/administrators';
import { useFocusFirstInvalid } from '@/features/admin/components/PasswordRecovery/useFocusFirstInvalid';

import InviteField from './InviteField';

interface FormState {
  attempt: number;
  error: string | null;
  fieldErrors: { name?: string; email?: string };
}

const INITIAL_STATE: FormState = { attempt: 0, error: null, fieldErrors: {} };
const CONNECTION_ERROR = 'No se pudo enviar la invitación. Revisa tu conexión e intenta de nuevo.';

export default function InviteForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [state, setState] = useState<FormState>(INITIAL_STATE);
  const [pending, setPending] = useState(false);
  const formRef = useFocusFirstInvalid<HTMLFormElement>(state.attempt);

  function fail(error: string, fieldErrors: FormState['fieldErrors'] = {}) {
    setState((previous) => ({ attempt: previous.attempt + 1, error, fieldErrors }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      const result = await inviteAdministrator({ name, email });
      if (!result.success) {
        const messageFor = (field: string) => result.issues?.find((issue) => issue.path[0] === field)?.message;
        fail(result.error, { name: messageFor('name'), email: messageFor('email') });
        return;
      }
      setState(INITIAL_STATE);
      setName('');
      setEmail('');
      if (result.data?.emailSent) {
        toast.success(`Invitación enviada a ${email.trim()}.`);
      } else {
        toast.warning('La invitación se guardó, pero el correo no salió. Usa «Reenviar invitación» en la lista.', {
          duration: Infinity,
          closeButton: true,
        });
      }
    } catch {
      fail(CONNECTION_ERROR);
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
      aria-busy={pending}
      aria-labelledby="invite-heading"
      className="space-y-4 rounded-xl border border-(--color-border) bg-(--color-white) p-4 md:p-6"
    >
      <div className="space-y-1">
        <h2 id="invite-heading" className="text-base font-semibold text-(--color-dark)">
          Invitar administrador
        </h2>
        <p className="max-w-prose text-sm text-(--color-muted)">
          Recibirá un correo para crear su contraseña. El enlace vence en 48 horas.
        </p>
      </div>
      <FormError message={state.error} />
      <div className="grid gap-4 md:grid-cols-2">
        <InviteField
          id="invite-name"
          name="name"
          label="Nombre"
          type="text"
          value={name}
          onChange={setName}
          error={state.fieldErrors.name}
        />
        <InviteField
          id="invite-email"
          name="email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          error={state.fieldErrors.email}
        />
      </div>
      <Button type="submit" loading={pending} className="w-full sm:w-auto">
        {pending ? 'Enviando…' : 'Enviar invitación'}
      </Button>
    </form>
  );
}
