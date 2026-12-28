'use client';

import { deleteProductColor, renameProductColor } from '@/features/admin/actions/productColors';
import { guardAction } from '@/features/admin/utils/guardAction';

import TaxonomyManager, { type TaxonomyActionResult } from './TaxonomyManager';
import { DEFAULT_NEW_COLOR_HEX } from './validation';

export interface ColorOption {
  id: string;
  name: string;
  label: string;
  hex: string | null;
}

interface Props {
  productColors: ColorOption[];
  pendingNewColors: { name: string; hex: string }[];
  selected: string[];
  onToggle: (name: string) => void;
  onAddPending: (color: { name: string; hex: string }) => void;
  onItemRenamedInForm: (oldName: string, newName: string) => void;
  onItemRemovedFromForm: (name: string) => void;
  onError: (msg: string) => void;
}

async function fetchColorUsageCount(name: string): Promise<number> {
  const res = await fetch(
    `/api/admin/product-color-usage?name=${encodeURIComponent(name)}`,
  );
  if (!res.ok) {
    throw new Error(`Request failed: ${res.status}`);
  }
  const data = (await res.json()) as { products: { product_id: string }[] };
  return data.products.length;
}

export default function ColorManager({
  productColors,
  pendingNewColors,
  selected,
  onToggle,
  onAddPending,
  onItemRenamedInForm,
  onItemRemovedFromForm,
  onError,
}: Props) {
  const dbNames = new Set(productColors.map((c) => c.name));
  const items: ColorOption[] = [
    ...productColors,
    ...pendingNewColors.flatMap((pc) =>
      dbNames.has(pc.name)
        ? []
        : [
            {
              id: pc.name,
              name: pc.name,
              label: pc.name.charAt(0).toUpperCase() + pc.name.slice(1),
              hex: pc.hex,
            },
          ],
    ),
  ];
  const pendingNames = pendingNewColors.map((pc) => pc.name);

  return (
    <TaxonomyManager<ColorOption>
      label="Colores"
      items={items}
      selected={selected}
      pendingNames={pendingNames}
      activeColor="primary"
      newPlaceholder="nombre del color..."
      addLabel="Nuevo color"
      onToggle={onToggle}
      onAddPending={(name, extra) =>
        onAddPending({ name, hex: extra.hex || DEFAULT_NEW_COLOR_HEX })
      }
      onRename={async (oldName, newName): Promise<TaxonomyActionResult> => {
        const r = await guardAction(() => renameProductColor(oldName, newName));
        return r.success ? { success: true } : { success: false, error: r.error };
      }}
      onItemRenamedInForm={onItemRenamedInForm}
      onDelete={async (name): Promise<TaxonomyActionResult> => {
        const r = await guardAction(() => deleteProductColor(name));
        return r.success ? { success: true } : { success: false, error: r.error };
      }}
      onItemRemovedFromForm={onItemRemovedFromForm}
      getUsageCount={fetchColorUsageCount}
      onError={onError}
      renderIcon={(c) =>
        c.hex ? (
          <span
            className="w-3 h-3 rounded-full inline-block border"
            style={{ background: c.hex, borderColor: 'var(--color-border)' }}
          />
        ) : null
      }
      renderExtraInput={(extra, setExtra) => (
        <label
          className="w-7 h-7 rounded-full border cursor-pointer block shrink-0 overflow-hidden relative has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--color-primary)"
          style={{
            borderColor: 'var(--color-border)',
            background: extra.hex || DEFAULT_NEW_COLOR_HEX,
          }}
        >
          <input
            type="color"
            aria-label="Elegir color"
            value={extra.hex || DEFAULT_NEW_COLOR_HEX}
            onChange={(e) => setExtra({ hex: e.target.value })}
            className="opacity-0 w-0 h-0 absolute"
          />
        </label>
      )}
      initialExtra={{ hex: DEFAULT_NEW_COLOR_HEX }}
    />
  );
}
