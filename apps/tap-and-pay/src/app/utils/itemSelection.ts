// Selección de "Elige lo tuyo": id → piezas elegidas. En la URL va como "id" o "id:piezas".
export type ItemSelection = Record<string, number>;

export function encodeSelection(
  selection: ItemSelection,
  quantityOf: (id: string) => number,
): string {
  return Object.entries(selection)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => (n >= quantityOf(id) ? id : `${id}:${n}`))
    .join(",");
}

export function decodeSelection(param: string | null): {
  ids: string[];
  quantities: ItemSelection;
} {
  const ids: string[] = [];
  const quantities: ItemSelection = {};
  for (const parte of (param || "").split(",")) {
    const [id, n] = parte.trim().split(":");
    if (!id) continue;
    ids.push(id);
    const piezas = parseInt(n, 10);
    if (piezas > 0) quantities[id] = piezas;
  }
  return { ids, quantities };
}

// Platillos elegidos con su cantidad ajustada a las piezas
export function selectedDishes<T extends { id: string; quantity: number }>(
  dishes: T[],
  ids: string[],
  quantities: ItemSelection,
): T[] {
  return dishes
    .filter((d) => ids.includes(d.id))
    .map((d) =>
      quantities[d.id] ? { ...d, quantity: quantities[d.id] } : d,
    );
}
