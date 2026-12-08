import { describe, expect, it, vi } from "vitest";
import {
  availableToAdd,
  createPurchaseLimitsService,
  isPurchaseLimitError,
  type PurchaseLimit,
} from "./purchaseLimits";

const limit: PurchaseLimit = {
  menu_item_id: 7,
  max_per_user: 3,
  purchased: 1,
  remaining: 2,
};

describe("availableToAdd", () => {
  it("sin tope regresa null", () => {
    expect(availableToAdd(undefined, [], 7)).toBeNull();
  });

  it("resta lo que ya está en el carrito de ese platillo", () => {
    const items = [
      { menuItemId: 7, cartItemId: "a", quantity: 1 },
      { menuItemId: 8, cartItemId: "b", quantity: 5 },
    ];
    expect(availableToAdd(limit, items, 7)).toBe(1);
  });

  it("no cuenta la línea que se está editando", () => {
    const items = [{ menuItemId: 7, cartItemId: "a", quantity: 2 }];
    expect(availableToAdd(limit, items, 7, "a")).toBe(2);
  });

  it("nunca regresa negativo", () => {
    const items = [{ id: 7, quantity: 5 }];
    expect(availableToAdd(limit, items, 7)).toBe(0);
  });
});

describe("isPurchaseLimitError", () => {
  it("reconoce el código en la raíz o en error", () => {
    expect(isPurchaseLimitError({ code: "purchase_limit_exceeded" })).toBe(
      true,
    );
    expect(
      isPurchaseLimitError({ error: { code: "purchase_limit_exceeded" } }),
    ).toBe(true);
    expect(isPurchaseLimitError({ error: { code: "other" } })).toBe(false);
  });
});

describe("createPurchaseLimitsService", () => {
  it("manda user_id si hay sesión y guest_id si no", async () => {
    const request = vi.fn().mockResolvedValue({ success: true, data: [] });
    const service = createPurchaseLimitsService(request);
    await service.getForRestaurant(15, { user_id: "u1", guest_id: "g1" });
    await service.getForRestaurant(15, { guest_id: "g1" });
    expect(request.mock.calls[0][0]).toBe(
      "/cart/purchase-limits?restaurant_id=15&user_id=u1",
    );
    expect(request.mock.calls[1][0]).toBe(
      "/cart/purchase-limits?restaurant_id=15&guest_id=g1",
    );
  });
});
