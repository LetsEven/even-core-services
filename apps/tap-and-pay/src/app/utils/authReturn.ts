type Params = { get(name: string): string | null } | null;

// A dónde regresar tras auth-selection/user: al cobro del carrito o al pago de la cuenta.
export function pathAfterAuth(searchParams: Params): string {
  if (searchParams?.get("next") === "cart") return "/order-confirm";
  return "/payment-options";
}

// Query para conservar el destino al pasar de auth-selection a user.
export function authReturnQuery(searchParams: Params): string {
  return searchParams?.get("next") === "cart" ? "?next=cart" : "";
}

export function storedGuestName(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("even-guest-name") || "";
}
