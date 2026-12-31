'use client';

import { Eye, EyeOff } from 'lucide-react';
import { type ComponentProps, useState } from 'react';

import { cn } from '@/lib/utils';

export default function PasswordInput({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  const [isVisible, setIsVisible] = useState(false);
  const Icon = isVisible ? EyeOff : Eye;

  return (
    <div className="relative">
      <input
        {...props}
        type={isVisible ? 'text' : 'password'}
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        className={cn(className, 'pr-12')}
      />
      <button
        type="button"
        aria-label="Mostrar contraseña"
        aria-pressed={isVisible}
        onClick={() => setIsVisible((current) => !current)}
        className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-lg text-(--color-muted) transition-colors hover:text-(--color-dark) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--color-primary)"
      >
        <Icon className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
