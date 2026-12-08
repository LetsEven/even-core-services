import type { ApiResponse, Requester } from "@even/api-client";

// #173: tope de piezas por comensal de por vida (menu_items.max_per_user).
// El backend lo valida en el carrito y antes del cargo; esto solo es para la UI.
export const PURCHASE_LIMIT_CODE = "purchase_limit_exceeded";

export interface PurchaseLimit {
  menu_item_id: number;
  max_per_user: number;
  purchased: number;
  remaining: number;
}

export interface PurchaseLimitIdentity {
  user_id?: string | null;
  guest_id?: string | null;
}

export function createPurchaseLimitsService(request: Requester) {
  return {
    async getForRestaurant(
      restaurantId: number,
      identity: PurchaseLimitIdentity,
    ): Promise<ApiResponse<PurchaseLimit[]>> {
      const params = new URLSearchParams({
        restaurant_id: String(restaurantId),
      });
      if (identity.user_id) params.set("user_id", identity.user_id);
      else if (identity.guest_id) params.set("guest_id", identity.guest_id);
      return request<PurchaseLimit[]>(
        `/cart/purchase-limits?${params.toString()}`,
      );
    },
  };
}

export type PurchaseLimitsService = ReturnType<
  typeof createPurchaseLimitsService
>;

/** ¿La respuesta del backend es el 409 del tope por comensal? */
// Acepta cualquier respuesta: cada app tiene su propio tipo de ApiResponse
export function isPurchaseLimitError(response: unknown): boolean {
  if (!response || typeof response !== "object") return false;
  const r = response as { code?: unknown; error?: unknown };
  if (r.code === PURCHASE_LIMIT_CODE) return true;
  return (
    !!r.error &&
    typeof r.error === "object" &&
    (r.error as { code?: unknown }).code === PURCHASE_LIMIT_CODE
  );
}

/**
 * Piezas que todavía se pueden agregar de un platillo: lo que le queda al
 * comensal menos lo que ya tiene en el carrito (sin contar la línea que se
 * edita). `null` = el platillo no tiene tope.
 */
export function availableToAdd(
  limit: PurchaseLimit | undefined,
  items: { menuItemId?: number; id?: number; cartItemId?: string; quantity: number }[],
  menuItemId: number,
  excludeCartItemId?: string | null,
): number | null {
  if (!limit) return null;
  const inCart = items
    .filter(
      (i) =>
        Number(i.menuItemId ?? i.id) === menuItemId &&
        (!excludeCartItemId || i.cartItemId !== excludeCartItemId),
    )
    .reduce((sum, i) => sum + i.quantity, 0);
  return Math.max(0, limit.remaining - inCart);
}
