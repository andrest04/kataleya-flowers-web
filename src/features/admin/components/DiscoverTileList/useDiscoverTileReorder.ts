'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { reorderDiscoverTiles } from '@/features/admin/actions/discoverTiles';
import { guardAction } from '@/features/admin/utils/guardAction';
import type { DiscoverTile } from '@/lib/database/repositories/discoverTiles';

export function useDiscoverTileReorder(
  items: DiscoverTile[],
  applyOrder: (ids: string[]) => void,
) {
  const [isSaving, setIsSaving] = useState(false);

  async function handleReorder(orderedIds: string[]) {
    const previousIds = items.map((item) => item.id);
    applyOrder(orderedIds);
    setIsSaving(true);
    try {
      const result = await guardAction(() => reorderDiscoverTiles(orderedIds));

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
