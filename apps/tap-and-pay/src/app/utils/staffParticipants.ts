import type { ActiveUser } from "../types/order";

// Cobros capturados en even-crew: "MESERO", "MESERO - Juan", "EFECTIVO", "TERMINAL"
const STAFF_NAME = /^(MESERO( - .*)?|EFECTIVO|TERMINAL)$/;

/** Solo comensales: quita a quien registró el cobro desde even-crew. */
export function excludeStaff(users: ActiveUser[] | null | undefined): ActiveUser[] {
  if (!Array.isArray(users)) return [];
  return users.filter((u) => u.user_id || u.guest_id || !STAFF_NAME.test(u.guest_name ?? ""));
}
