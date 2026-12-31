'use client';

import { Info } from 'lucide-react';
import { useId, useState } from 'react';

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/primitives/tooltip';

interface InfoTooltipProps {
  label: string;
}

export default function InfoTooltip({ label }: InfoTooltipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const descriptionId = useId();

  return (
    <TooltipProvider>
      <span id={descriptionId} className="sr-only">
        {label}
      </span>
      <Tooltip open={isOpen} onOpenChange={setIsOpen}>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label="Más información"
            aria-describedby={descriptionId}
            onPointerDown={(event) => event.preventDefault()}
            onClick={(event) => {
              event.preventDefault();
              setIsOpen(true);
            }}
            className="relative inline-flex size-4 shrink-0 items-center justify-center text-(--color-muted) transition-opacity after:absolute after:-inset-3.5 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-primary)"
          >
            <Info className="size-4" aria-hidden="true" strokeWidth={1.8} />
          </button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
