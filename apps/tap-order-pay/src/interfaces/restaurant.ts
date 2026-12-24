// Interface que coincide con la estructura de la base de datos
export interface Restaurant {
  id: number;
  user_id: number;
  name: string;
  description: string | null;
  logo_url: string | null;
  banner_url: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  is_active: boolean;
  // Override por sucursal (/complete); false = menú sin fotos de platillos
  menu_show_images?: boolean;
  menu_limited_by_service?: boolean;
  opening_hours?: {
    [key: string]: {
      is_closed: boolean;
      open_time: string;
      close_time: string;
      is_all_day?: boolean;
    };
  };
  created_at: string;
  updated_at: string;
  billing_enabled?: boolean;
}

// Interface simplificada para uso en componentes
export interface RestaurantDisplay {
  id: number;
  name: string;
  description: string;
  logo: string;
  banner: string;
}
