'use client';

import { Plus, Trash2 } from 'lucide-react';

import Button from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { ProductFormData } from '@/features/admin/types';

import { FieldError } from './FieldError';
import type { FieldErrors } from './validation';

interface Props {
  form: ProductFormData;
  variantKeys: string[];
  fieldErrors: FieldErrors;
  addPriceVariant: () => void;
  updateVariantField: (i: number, field: 'label' | 'price', val: string) => void;
  removeVariant: (i: number) => void;
}

export default function ProductFormPriceVariants({
  form,
  variantKeys,
  fieldErrors,
  addPriceVariant,
  updateVariantField,
  removeVariant,
}: Props) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm leading-none font-medium select-none">Variantes de precio</legend>
      <div className="space-y-2">
        {(form.priceVariants ?? []).map((v, i) => {
          const labelError = fieldErrors[`priceVariants.${String(i)}.label`];
          const priceError = fieldErrors[`priceVariants.${String(i)}.price`];
          const labelErrorId = `price-variant-${String(i)}-label-error`;
          const priceErrorId = `price-variant-${String(i)}-price-error`;
          return (
            <div key={variantKeys[i]} className="flex flex-col gap-1">
              <div className="flex gap-2 items-center">
                <Input
                  type="text"
                  value={v.label}
                  onChange={(e) => updateVariantField(i, 'label', e.target.value)}
                  placeholder="ej. 12 rosas"
                  style={{ flex: 2 }}
                  aria-label={`Nombre de la variante ${String(i + 1)}`}
                  aria-invalid={Boolean(labelError)}
                  aria-describedby={labelError ? labelErrorId : undefined}
                />
                <Input
                  type="number"
                  value={v.price}
                  onChange={(e) => updateVariantField(i, 'price', e.target.value)}
                  placeholder="Precio"
                  min={0}
                  step={0.01}
                  style={{ flex: 1 }}
                  aria-label={`Precio de la variante ${String(i + 1)}`}
                  aria-invalid={Boolean(priceError)}
                  aria-describedby={priceError ? priceErrorId : undefined}
                />
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => removeVariant(i)}
                  className="px-2"
                  aria-label={`Eliminar variante ${String(i + 1)}`}
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </Button>
              </div>
              <FieldError id={labelErrorId} message={labelError} />
              <FieldError id={priceErrorId} message={priceError} />
            </div>
          );
        })}
        <Button variant="ghost" size="sm" onClick={addPriceVariant}>
          <Plus className="w-4 h-4" aria-hidden="true" /> Agregar variante
        </Button>
      </div>
    </fieldset>
  );
}
