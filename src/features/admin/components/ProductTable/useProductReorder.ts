'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { reorderProducts } from '@/features/admin/actions/products';
import type { AdminProductListRow } from '@/features/admin/queries/products';
import { guardAction } from '@/features/admin/utils/guardAction';

export function useProductReorder(
  items: AdminProductListRow[],
  applyOrder: (ids: string[]) => void,
) {
  const [isSaving, setIsSaving] = useState(false);

  async function handleReorder(orderedIds: string[]) {
    const previousIds = items.map((item) => item.id);
    applyOrder(orderedIds);
    setIsSaving(true);
    try {
      const result = await guardAction(() => reorderProducts(orderedIds));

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
