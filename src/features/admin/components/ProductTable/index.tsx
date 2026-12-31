'use client';

import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import EmptyState from '@/components/ui/EmptyState';
import { Table, TableBody } from '@/components/ui/primitives/table';
import SortableList from '@/components/ui/SortableList';
import SortableItem from '@/components/ui/SortableList/SortableItem';
import ToggleSwitch from '@/components/ui/ToggleSwitch';
import type { AdminProductListRow } from '@/features/admin/queries/products';

import ProductBulkBar from './ProductBulkBar';
import ProductSelectCheckbox from './ProductSelectCheckbox';
import ProductTableHeader from './ProductTableHeader';
import ProductTableImage from './ProductTableImage';
import ProductTableStaticRow from './ProductTableStaticRow';
import { useProductReorder } from './useProductReorder';
import { useProductSelection } from './useProductSelection';
import { useProductTable } from './useProductTable';

interface ProductTableProps {
  emptyMessage?: string;
  products: AdminProductListRow[];
  selectable?: boolean;
  sortable?: boolean;
}

export default function ProductTable({
  emptyMessage = 'No hay productos en esta categoría todavía.',
  products,
  selectable = false,
  sortable = false,
}: ProductTableProps) {
  const table = useProductTable(products);
  const selection = useProductSelection(table.items);
  const reorder = useProductReorder(table.items, table.applyOrder);
  const orderedIds = table.items.map((product) => product.id);
  const labelOf = (id: string) =>
    table.items.find((product) => product.id === id)?.name ?? 'el producto';

  if (table.items.length === 0) {
    return <EmptyState message={emptyMessage} />;
  }

  const dialog = (
    <ConfirmDialog
      open={table.deleteTarget !== null}
      title="Eliminar producto"
      description={table.deleteTarget ? `¿Eliminar el producto "${table.deleteTarget.name}"? Esta acción no se puede deshacer.` : ''}
      confirmLabel="Eliminar"
      loading={table.deletingId !== null}
      onConfirm={() => void table.confirmDelete()}
      onCancel={table.cancelDelete}
    />
  );

  const bulkDialog = (
    <ConfirmDialog
      open={selection.confirmingDelete}
      title="Eliminar productos"
      description={`¿Eliminar ${selection.selectedCount} producto${selection.selectedCount !== 1 ? 's' : ''}? Esta acción no se puede deshacer y también borra sus fotos.`}
      confirmLabel="Eliminar"
      loading={selection.isPending}
      onConfirm={() => void selection.confirmDelete()}
      onCancel={selection.cancelDelete}
    />
  );

  return (
    <div className="space-y-3">
      {selectable ? (
        <ProductBulkBar
          disabled={selection.isPending}
          selectedCount={selection.selectedCount}
          onDelete={selection.requestDelete}
          onSetStatus={(isActive) => void selection.setStatus(isActive)}
        />
      ) : null}
      {sortable ? (
        <p className="text-sm text-(--color-muted)">
          Arrastra una fila por el asa para cambiar el orden en que se ven en el sitio. Con teclado:
          enfoca el asa, presiona la barra espaciadora, mueve con las flechas y suelta con la barra
          espaciadora.
        </p>
      ) : null}
      <div className="hidden overflow-hidden rounded-xl md:block" style={{ border: '1px solid var(--color-border)' }}>
        <Table aria-label="Productos" style={{ fontFamily: 'var(--font-body)' }}>
          <ProductTableHeader
            allSelected={selection.allSelected}
            someSelected={selection.selectedCount > 0}
            onToggleAll={selectable ? selection.toggleAll : undefined}
            sortable={sortable}
          />
          <TableBody>
            {sortable ? (
              <SortableList
                ids={orderedIds}
                getItemLabel={labelOf}
                onReorder={(ids) => void reorder.handleReorder(ids)}
              >
                {table.items.map((product, index) => (
                  <SortableItem key={product.id} id={product.id}>
                    {(sortableProps) => (
                      <ProductTableStaticRow
                        product={product}
                        zebra={index % 2 === 0}
                        deletingId={table.deletingId}
                        isSelected={selection.isSelected(product.id)}
                        onSelect={selectable ? selection.toggleOne : undefined}
                        onToggleStatus={(id, checked) => void table.handleToggleStatus(id, checked)}
                        onDelete={(id, name) => table.requestDelete({ id, name })}
                        sortableProps={sortableProps}
                      />
                    )}
                  </SortableItem>
                ))}
              </SortableList>
            ) : (
              table.items.map((product, index) => (
                <ProductTableStaticRow
                  key={product.id}
                  product={product}
                  zebra={index % 2 === 0}
                  deletingId={table.deletingId}
                  isSelected={selection.isSelected(product.id)}
                  onSelect={selectable ? selection.toggleOne : undefined}
                  onToggleStatus={(id, checked) => void table.handleToggleStatus(id, checked)}
                  onDelete={(id, name) => table.requestDelete({ id, name })}
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <div className="grid grid-cols-2 gap-3 md:hidden">
        {table.items.map((product) => (
          <article
            key={product.id}
            className="flex flex-col gap-2 rounded-xl p-3"
            style={{ background: 'var(--color-white)', border: '1px solid var(--color-border)' }}
          >
            {selectable ? (
              <ProductSelectCheckbox
                checked={selection.isSelected(product.id)}
                label={`Seleccionar ${product.name}`}
                onChange={(selected) => selection.toggleOne(product.id, selected)}
              />
            ) : null}
            <ProductTableImage product={product} sizeClass="w-full aspect-square" sizes="(max-width: 768px) 50vw, 200px" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{product.name}</p>
              <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                S/ {Number(product.price).toFixed(2)}
              </p>
            </div>
            <ToggleSwitch
              checked={product.isActive}
              label={`${product.isActive ? 'Desactivar' : 'Activar'} ${product.name}`}
              onChange={(checked) => void table.handleToggleStatus(product.id, checked)}
            />
            <div className="flex flex-col gap-1.5">
              <Button variant="ghost" size="sm" fullWidth href={`/admin/productos/${product.id}`}>
                Editar
              </Button>
              <Button
                variant="destructive"
                size="sm"
                fullWidth
                onClick={() => table.requestDelete({ id: product.id, name: product.name })}
                disabled={table.deletingId === product.id}
              >
                {table.deletingId === product.id ? 'Eliminando…' : 'Eliminar'}
              </Button>
            </div>
          </article>
        ))}
      </div>
      {dialog}
      {bulkDialog}
    </div>
  );
}
