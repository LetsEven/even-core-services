export interface CustomFieldOption {
  id: string;
  name: string;
  price: number;
  agotado?: boolean;
}

export interface CustomField {
  id: string;
  name: string;
  type: "dropdown" | "checkboxes" | "dropdown-quantity" | string;
  options?: CustomFieldOption[];
  required?: boolean;
  maxSelections?: number;
  minSelections?: number;
  origin?: "addon" | "modifier";
}

export interface MenuItem {
  id: number;
  section_id: number;
  name: string;
  description: string | null;
  image_url: string | null;
  price: number;
  discount: number;
  custom_fields: CustomField[] | string | null;
  is_available: boolean;
  is_out_of_stock?: boolean;
  display_order: number;
}

export interface MenuSection {
  id: number;
  name: string;
  display_order: number;
  items: MenuItem[];
}

export interface SelectedOption {
  optionId: string;
  optionName: string;
  price: number;
  quantity?: number;
}

export interface CartCustomField {
  fieldId: string;
  fieldName: string;
  fieldType?: string;
  origin?: "addon" | "modifier";
  selectedOptions: SelectedOption[];
}

// Línea del carrito compartido (/cart), ya normalizada
export interface CartLine {
  cartItemId: string;
  menuItemId: number;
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

export interface CartOrderDish {
  id: string;
  item: string;
  quantity: number;
  price: number;
  extra_price: number;
  images: string[];
  custom_fields: CartCustomField[] | null;
  special_instructions: string | null;
  status: "preparing" | "ready" | "delivered" | string;
}

export interface CartOrder {
  id: string;
  tap_pay_order_id: string;
  user_id: string | null;
  guest_id: string | null;
  customer_name: string | null;
  total_amount: number;
  payment_status: string;
  order_status: "preparing" | "ready" | "delivered" | "cancelled";
  // not_applicable = pedido aparte; pending/synced/failed = entró a la cuenta (folio del POS)
  pos_sync_status?: "not_applicable" | "pending" | "synced" | "failed";
  created_at: string;
  dish_order: CartOrderDish[];
}

export function parseCustomFields(
  raw: MenuItem["custom_fields"],
): CustomField[] {
  if (!raw) return [];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return Array.isArray(raw) ? raw : [];
}
