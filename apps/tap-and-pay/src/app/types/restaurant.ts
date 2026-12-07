export interface Restaurant {
  id: number;
  name: string;
  logo_url?: string;
  banner_url?: string | null;
  primary_color?: string;
  secondary_color?: string;
  billing_enabled?: boolean;
  // Override por sucursal (/complete); false = menú sin fotos de platillos
  menu_show_images?: boolean;
  // Override por sucursal (/complete); true = se puede pedir desde la cuenta ("+ Pedir")
  tap_pay_ordering_enabled?: boolean;
  tap_pay_ordering_opens_folio?: boolean;
}

export interface Branch {
  id: number;
  restaurant_id: number;
  branch_number: number;
  name: string;
  address?: string;
}

export interface RestaurantParams {
  restaurantId: string;
  branchNumber: string;
  tableNumber?: string;
}
