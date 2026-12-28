export function formatResultCount(count: number): string {
  return `${count} ${count === 1 ? 'arreglo' : 'arreglos'}`;
}

export function formatShowResultsLabel(count: number): string {
  const label = formatResultCount(count);
  return count === 0 ? `Cerrar (${label})` : `Ver ${label}`;
}
