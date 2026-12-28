'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { reorderCategories } from '@/features/admin/actions/categories';
import { guardAction } from '@/features/admin/utils/guardAction';
import type { Category } from '@/lib/database/repositories/categories';

export function useCategoryReorder(
  items: Category[],
  applyOrder: (ids: string[]) => void,
) {
  const [isSaving, setIsSaving] = useState(false);

  async function handleReorder(orderedIds: string[]) {
    const previousIds = items.map((item) => item.id);
    applyOrder(orderedIds);
    setIsSaving(true);
    try {
      const result = await guardAction(() => reorderCategories(orderedIds));

      if (!result.success) {
        applyOrder(previousIds);
        toast.error(`No se pudo guardar el orden: ${result.error ?? 'Error desconocido'}`);
        return;
      }
      toast.success('Orden guardado.');
    } finally {
      setIsSaving(false);
    }
  }

  return { handleReorder, isSaving };
}
