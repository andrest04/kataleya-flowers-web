'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useRef, useState } from 'react';

import Button from '@/components/ui/Button';
import { FormError,FormField } from '@/components/ui/FormField';
import InfoTooltip from '@/components/ui/InfoTooltip';
import { Input, Textarea } from '@/components/ui/Input';
import ToggleSwitch from '@/components/ui/ToggleSwitch';
import { createCategory, updateCategory } from '@/features/admin/actions/categories';
import ImageUploader from '@/features/admin/components/ImageUploader';
import type { CategoryFormData } from '@/features/admin/types';
import { guardAction } from '@/features/admin/utils/guardAction';
import { slugify } from '@/features/admin/utils/slugify';
import type { Category } from '@/lib/database/repositories/categories';

interface CategoryFormProps {
  category?: Category;
}

function categoryToFormData(category: Category): Omit<CategoryFormData, 'displayOrder'> {
  return {
    name: category.name,
    slug: category.slug,
    description: category.description,
    occasion: category.occasion ?? '',
    imageUrl: category.imageUrl ?? '',
    isActive: category.isActive,
    isFeatured: category.isFeatured,
  };
}

interface FormState {
  attempt: number;
  error?: string;
  values?: CategoryFormData;
}

export default function CategoryForm({ category }: CategoryFormProps) {
  const router = useRouter();
  const slugRef = useRef<HTMLInputElement>(null);
  const isEditing = Boolean(category);
  const initial = category
    ? categoryToFormData(category)
    : { name: '', slug: '', description: '', occasion: '', imageUrl: '', isActive: true, isFeatured: false };
  const [imageUrl, setImageUrl] = useState(initial.imageUrl);
  const [isActive, setIsActive] = useState(initial.isActive);
    const [isFeatured, setIsFeatured] = useState(initial.isFeatured);
    const autoSlugRef = useRef(!isEditing);

  const [state, formAction, isPending] = useActionState<FormState, FormData>(
    async (prev: FormState, formData: FormData) => {
      const data: CategoryFormData = {
        name: formData.get('name') as string,
        slug: formData.get('slug') as string,
        description: formData.get('description') as string,
        occasion: formData.get('occasion') as string,
        imageUrl: formData.get('imageUrl') as string,
        displayOrder: category?.displayOrder ?? 0,
        isActive: formData.get('isActive') === 'on',
        isFeatured: formData.get('isFeatured') === 'on',
      };

      const result = await guardAction(() => (category
        ? updateCategory(category.id, data)
        : createCategory(data)));

      if (!result.success) {
        return {
          attempt: prev.attempt + 1,
          error: result.error ?? 'Error desconocido',
          values: data,
        };
      }

      router.push('/admin/categorias');
      return { attempt: prev.attempt + 1, values: data };
    },
    { attempt: 0 }
  );
  const values = state.values ?? initial;

  return (
    <form action={formAction} className="space-y-5">
      <FormError message={state.error} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <FormField label="Nombre" required htmlFor="name">
          <Input
            id="name"
            name="name"
            type="text"
            required
            aria-required="true"
            key={state.attempt}
            defaultValue={values.name}
            onChange={(e) => {
              if (autoSlugRef.current && slugRef.current) {
                slugRef.current.value = slugify(e.target.value);
              }
            }}
          />
        </FormField>

        <FormField label="Dirección web" htmlFor="slug">
          <div className="flex items-center gap-2">
            <Input
              ref={slugRef}
              id="slug"
              name="slug"
              type="text"
              key={state.attempt}
              defaultValue={values.slug}
              placeholder="se genera desde el nombre"
              readOnly
              aria-readonly="true"
              className="flex-1"
            />
            {isEditing && (
              <button
                type="button"
                onClick={() => {
                  const nameInput = document.getElementById('name') as HTMLInputElement | null;
                  if (slugRef.current && nameInput) {
                    slugRef.current.value = slugify(nameInput.value);
                    autoSlugRef.current = true;
                  }
                }}
                className="text-xs underline text-(--color-primary) hover:opacity-80 cursor-pointer"
                aria-label="Regenerar la dirección web desde el nombre. Cambiarla puede romper enlaces públicos ya indexados."
                title="Cambiar la dirección web puede romper enlaces públicos ya indexados."
              >
                Regenerar
              </button>
            )}
          </div>
        </FormField>
      </div>

      <FormField
        label="Descripción"
        required
        htmlFor="description"
        action={
          <InfoTooltip label="Esta descripción se usa como meta description para Google. Menciona tu distrito (Barranco) y Lima para aparecer en búsquedas locales." />
        }
      >
        <Textarea
          id="description"
          name="description"
          required
          aria-required="true"
          rows={3}
          key={state.attempt}
          defaultValue={values.description}
        />
      </FormField>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <FormField label="Ocasión" htmlFor="occasion">
          <Input
            id="occasion"
            name="occasion"
            type="text"
            key={state.attempt}
            defaultValue={values.occasion}
            placeholder="ej: cumpleaños, amor, condolencias"
          />
        </FormField>

        <FormField label="Imagen" htmlFor="imageUrl">
          <input type="hidden" name="imageUrl" value={imageUrl} />
          <ImageUploader
            value={imageUrl}
            onChange={setImageUrl}
            folder="categorias"
          />
        </FormField>
      </div>

      <div className="flex flex-col gap-3">
            <input type="hidden" name="isActive" value={isActive ? 'on' : ''} />
            <input type="hidden" name="isFeatured" value={isFeatured ? 'on' : ''} />
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-(--color-dark)">Activa</span>
              <ToggleSwitch
                checked={isActive}
                onChange={setIsActive}
                label="Categoría activa"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-(--color-dark)">Destacada</span>
              <ToggleSwitch
                checked={isFeatured}
                onChange={setIsFeatured}
                label="Categoría destacada"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
        <Button type="submit" variant="primary" size="md" loading={isPending}>
          {isPending
            ? (isEditing ? 'Guardando…' : 'Creando…')
            : (isEditing ? 'Guardar cambios' : 'Crear categoría')}
        </Button>
        <Button variant="ghost" size="md" onClick={() => router.push('/admin/categorias')}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
