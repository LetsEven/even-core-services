import { requestWithAuth, type ApiResponse } from "./request-helper";
import type { CartCustomField, CartLine } from "../types/menu";

// Carrito compartido del backend (/cart): mismo que usan TO&P y Pick & Go.
interface ApiCartItem {
  id: string;
  menu_item_id: number;
  name: string;
  description: string;
  images: string[];
  quantity: number;
  price: number;
  extraPrice: number;
  customFields: CartCustomField[];
  subtotal: number;
  specialInstructions?: string | null;
  isPromoItem?: boolean;
  userDiscountId?: string | null;
}

interface ApiCart {
  cart_id: string | null;
  items: ApiCartItem[];
  total_items: number;
  total_amount: number;
  order_notes?: string | null;
}

class CartApiService {
  private userId: string | null = null;
  private restaurantId: number | null = null;
  private branchNumber: number | null = null;

  setContext(userId: string | null, restaurantId: number, branchNumber: number) {
    this.userId = userId;
    this.restaurantId = restaurantId;
    this.branchNumber = branchNumber;
  }

  private identity(): { user_id?: string; guest_id?: string } {
    if (this.userId) return { user_id: this.userId };
    const guestId =
      typeof window !== "undefined"
        ? localStorage.getItem("even-guest-id") || ""
        : "";
    return { guest_id: guestId };
  }

  private scope() {
    return {
      ...this.identity(),
      restaurant_id: this.restaurantId,
      branch_number: this.branchNumber,
    };
  }

  async getCart(): Promise<{ items: CartLine[]; totalAmount: number; orderNotes: string }> {
    const params = new URLSearchParams(this.identity() as Record<string, string>);
    if (this.restaurantId) params.append("restaurant_id", String(this.restaurantId));
    if (this.branchNumber) params.append("branch_number", String(this.branchNumber));
    const res = await requestWithAuth<ApiCart>(`/cart?${params.toString()}`);
    const items = (res.success && res.data?.items) || [];
    return {
      items: items.map((i) => ({
        cartItemId: i.id,
        menuItemId: i.menu_item_id,
        name: i.name,
        description: i.description,
        images: i.images || [],
        quantity: i.quantity,
        price: Number(i.price),
        extraPrice: Number(i.extraPrice || 0),
        customFields: i.customFields || [],
        subtotal: Number(i.subtotal),
        specialInstructions: i.specialInstructions ?? null,
        isPromoItem: i.isPromoItem,
        userDiscountId: i.userDiscountId ?? null,
      })),
      totalAmount: Number((res.success && res.data?.total_amount) || 0),
      orderNotes: (res.success && res.data?.order_notes) || "",
    };
  }

  addToCart(input: {
    menuItemId: number;
    quantity: number;
    customFields: CartCustomField[];
    extraPrice: number;
    price: number;
    specialInstructions?: string | null;
  }): Promise<ApiResponse<{ cart_item_id: string }>> {
    return requestWithAuth("/cart", {
      method: "POST",
      body: JSON.stringify({
        ...this.scope(),
        menu_item_id: input.menuItemId,
        quantity: input.quantity,
        custom_fields: input.customFields,
        extra_price: input.extraPrice,
        price: input.price,
        service: "tap-pay",
        ...(input.specialInstructions
          ? { special_instructions: input.specialInstructions }
          : {}),
      }),
    });
  }

  updateQuantity(cartItemId: string, quantity: number) {
    return requestWithAuth<{ message: string }>(`/cart/items/${cartItemId}`, {
      method: "PATCH",
      body: JSON.stringify({ quantity }),
    });
  }

  removeItem(cartItemId: string) {
    return requestWithAuth<{ message: string }>(`/cart/items/${cartItemId}`, {
      method: "DELETE",
    });
  }

  updateOrderNotes(orderNotes: string | null) {
    return requestWithAuth<{ message: string }>("/cart/notes", {
      method: "PATCH",
      body: JSON.stringify({ ...this.scope(), order_notes: orderNotes || null }),
    });
  }

  clear() {
    return requestWithAuth<{ message: string }>("/cart", {
      method: "DELETE",
      body: JSON.stringify(this.scope()),
    });
  }
}

export const cartApi = new CartApiService();
