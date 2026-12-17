import { describe, expect, it } from "vitest";
import type { ActiveUser } from "../types/order";
import { excludeStaff } from "./staffParticipants";

const user = (over: Partial<ActiveUser>): ActiveUser => ({
  id: "u1",
  table_order_id: "o1",
  user_id: null,
  guest_id: null,
  amount_paid: 0,
  created_at: "",
  ...over,
});

describe("excludeStaff", () => {
  it("quita los cobros registrados por el mesero", () => {
    const names = ["MESERO", "MESERO - LEO", "EFECTIVO", "TERMINAL"];
    expect(excludeStaff(names.map((guest_name) => user({ guest_name })))).toEqual([]);
  });

  it("conserva a los comensales, aunque se llamen parecido", () => {
    const diners = [
      user({ guest_name: "Pepe", guest_id: "guest-1" }),
      user({ guest_name: "MESERO", guest_id: "guest-2" }),
      user({ user_id: "user-1" }),
      user({ guest_name: "Meseron" }),
    ];
    expect(excludeStaff(diners)).toEqual(diners);
  });

  it("sin datos regresa una lista vacía", () => {
    expect(excludeStaff(undefined)).toEqual([]);
  });
});
