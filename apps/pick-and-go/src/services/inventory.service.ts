import { requestWithAuth, type ApiResponse } from "./request-helper";

// Modo carnicería: existencias en vivo del POS (Cedasa) y apartados.

export interface InventoryPiece {
  lotId: string;
  lotRef: string | null;
  weightKg: number;
  price: number;
}

export type DishStock =
  | {
      kind: "lot";
      pricePerKg: number;
      discountPercentage: number;
      available: number;
      pieces: InventoryPiece[];
    }
  | {
      kind: "pooled";
      unitPrice: number;
      discountPercentage: number;
      unitWeightKg: number | null;
      available: number;
    };

export interface HoldUnavailableLine {
  cartItemId: string | null;
  menuItemId: number | null;
  lotId: string | null;
  weightKg: number | null;
  available: number;
}

export interface HoldResult {
  applies: boolean;
  ok?: boolean;
  reason?:
    | "sin_existencia"
    | "pos_rechazo"
    | "pos_no_disponible"
    | "descuento_no_aplica";
  message?: string | null;
  unavailable?: HoldUnavailableLine[];
  expiresAt?: string;
  priceChanges?: Array<{
    cartItemId: string;
    name: string;
    before: number;
    after: number;
  }>;
}

const BASE = "/pick-and-go/inventory";

// Sucursales sin inventario en línea: no se vuelve a preguntar en la sesión
const SIN_INVENTARIO_KEY = "even-sin-inventario";

function sucursalSinInventario(restaurantId: number, branchNumber: number) {
  if (typeof window === "undefined") return false;
  const lista = sessionStorage.getItem(SIN_INVENTARIO_KEY) || "";
  return lista.split(",").includes(`${restaurantId}:${branchNumber}`);
}

function marcarSinInventario(restaurantId: number, branchNumber: number) {
  if (typeof window === "undefined") return;
  const lista = (sessionStorage.getItem(SIN_INVENTARIO_KEY) || "")
    .split(",")
    .filter(Boolean);
  lista.push(`${restaurantId}:${branchNumber}`);
  sessionStorage.setItem(SIN_INVENTARIO_KEY, lista.join(","));
}

// Precarga: el menú la pide al tocar la tarjeta y el platillo la lee al abrir.
// Mismo TTL que la caché de existencias del backend.
const STOCK_TTL_MS = 10_000;
const cacheStock = new Map<
  string,
  { at: number; promise: Promise<DishStock | null>; data?: DishStock | null }
>();
const llaveStock = (m: number, r: number, b: number) => `${r}|${b}|${m}`;

class InventoryService {
  // Lo ya precargado, sin esperar (undefined = aún no hay respuesta)
  peekDishStock(
    menuItemId: number,
    restaurantId: number,
    branchNumber: number,
  ): DishStock | null | undefined {
    if (sucursalSinInventario(restaurantId, branchNumber)) return null;
    const c = cacheStock.get(
      llaveStock(menuItemId, restaurantId, branchNumber),
    );
    if (!c || Date.now() - c.at > STOCK_TTL_MS) return undefined;
    return c.data;
  }

  // null = el platillo o la sucursal no manejan inventario en línea
  getDishStock(
    menuItemId: number,
    restaurantId: number,
    branchNumber: number,
    { fresh = false }: { fresh?: boolean } = {},
  ): Promise<DishStock | null> {
    const llave = llaveStock(menuItemId, restaurantId, branchNumber);
    const previo = cacheStock.get(llave);
    if (!fresh && previo && Date.now() - previo.at < STOCK_TTL_MS) {
      return previo.promise;
    }
    const entrada: {
      at: number;
      promise: Promise<DishStock | null>;
      data?: DishStock | null;
    } = {
      at: Date.now(),
      promise: this.pedirExistencias(menuItemId, restaurantId, branchNumber),
    };
    entrada.promise.then((d) => (entrada.data = d));
    cacheStock.set(llave, entrada);
    return entrada.promise;
  }

  private async pedirExistencias(
    menuItemId: number,
    restaurantId: number,
    branchNumber: number,
  ): Promise<DishStock | null> {
    if (sucursalSinInventario(restaurantId, branchNumber)) return null;
    const res = await requestWithAuth<DishStock>(
      `${BASE}/${menuItemId}?restaurant_id=${restaurantId}&branch_number=${branchNumber}`,
    );
    if (res.success && res.data) return res.data;
    if (res.error?.code === "sin_inventario") {
      marcarSinInventario(restaurantId, branchNumber);
    }
    return null;
  }

  addLotToCart(
    menuItemId: number,
    lotId: string,
    restaurantId: number,
    branchNumber: number,
  ): Promise<ApiResponse<{ cartItemId: string; piece: InventoryPiece }>> {
    return requestWithAuth(`${BASE}/lots`, {
      method: "POST",
      body: JSON.stringify({
        menu_item_id: menuItemId,
        lot_id: lotId,
        restaurant_id: restaurantId,
        branch_number: branchNumber,
      }),
    });
  }

  async hold(
    restaurantId: number,
    branchNumber: number,
  ): Promise<HoldResult | null> {
    if (sucursalSinInventario(restaurantId, branchNumber)) {
      return { applies: false };
    }
    const res = await requestWithAuth<HoldResult>(`${BASE}/hold`, {
      method: "POST",
      body: JSON.stringify({
        restaurant_id: restaurantId,
        branch_number: branchNumber,
      }),
    });
    return res.data ?? null;
  }

  async extendHold(restaurantId: number, branchNumber: number) {
    if (sucursalSinInventario(restaurantId, branchNumber)) return;
    await requestWithAuth(`${BASE}/hold/extend`, {
      method: "POST",
      body: JSON.stringify({
        restaurant_id: restaurantId,
        branch_number: branchNumber,
      }),
    });
  }
}

export const inventoryService = new InventoryService();
