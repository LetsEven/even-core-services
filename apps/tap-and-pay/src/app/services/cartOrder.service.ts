import { requestWithAuth, type ApiResponse } from "./request-helper";
import type { CartOrder, MenuSection } from "../types/menu";

const API_URL = process.env.NEXT_PUBLIC_API_URL;
const MENU_TTL_MS = 60_000;

export interface ConfirmCartOrderBody {
  tap_pay_order_id: string | null;
  table_number?: string | null;
  restaurant_id: number;
  branch_number: number;
  customer_name: string;
  customer_email?: string | null;
  customer_phone?: string | null;
  guest_id?: string | null;
  user_id?: string | null;
  is_guest: boolean;
  order_notes?: string | null;
  items: Array<{
    item: string;
    quantity: number;
    price: number;
    images: string[];
    custom_fields: unknown;
    extra_price: number;
    menu_item_id: number;
    special_instructions: string | null;
    user_discount_id: string | null;
    is_promo_item: boolean;
    cart_item_id: string;
  }>;
  base_amount: number;
  tip_amount: number;
  total_amount_charged: number;
  ecartpay_order_id: string;
  payment_method_id: string | null;
  payment_source: string;
  currency: "MXN";
}

class CartOrderService {
  // Menú vigente de la sucursal (mismo /complete que ya carga el restaurante)
  // Menú en memoria 60 s (y una sola petición si se pide dos veces a la vez)
  private menus = new Map<
    string,
    { promesa: Promise<MenuSection[]>; desde: number; valor?: MenuSection[] }
  >();

  // Menú ya cargado (sin esperar): la pantalla arranca directo, sin skeleton
  menuEnMemoria(restaurantId: number, branchNumber: number): MenuSection[] | null {
    const guardado = this.menus.get(`${restaurantId}-${branchNumber}`);
    return guardado?.valor && Date.now() - guardado.desde < MENU_TTL_MS ? guardado.valor : null;
  }

  getMenu(restaurantId: number, branchNumber: number): Promise<MenuSection[]> {
    const llave = `${restaurantId}-${branchNumber}`;
    const guardado = this.menus.get(llave);
    if (guardado && Date.now() - guardado.desde < MENU_TTL_MS) return guardado.promesa;
    const promesa = fetch(`${API_URL}/restaurants/${restaurantId}/${branchNumber}/complete?service=tap-pay`)
      .then(async (res) => {
        if (!res.ok) throw new Error("menu_unavailable");
        const json = await res.json();
        const menu = (json?.data?.menu as MenuSection[]) || [];
        const entrada = this.menus.get(llave);
        if (entrada) entrada.valor = menu;
        return menu;
      })
      .catch((err) => {
        this.menus.delete(llave);
        throw err;
      });
    this.menus.set(llave, { promesa, desde: Date.now() });
    return promesa;
  }

  confirm(body: ConfirmCartOrderBody): Promise<ApiResponse<{ order: { id: string } }>> {
    return requestWithAuth("/tap-pay/cart-orders/confirm", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  async listByAccount(tapPayOrderId: string): Promise<CartOrder[]> {
    const res = await requestWithAuth<CartOrder[]>(
      `/tap-pay/orders/${tapPayOrderId}/cart-orders`,
    );
    return (res.success && res.data) || [];
  }
}

export const cartOrderService = new CartOrderService();
