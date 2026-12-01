import { beforeEach, describe, expect, it, vi } from "vitest";

const requestWithAuth = vi.fn();
vi.mock("@/app/services/request-helper", () => ({
  requestWithAuth: (...args: unknown[]) => requestWithAuth(...args),
}));

import { exigirAbonoAplicado, paymentService } from "./payment.service";

beforeEach(() => requestWithAuth.mockReset());

describe("exigirAbonoAplicado", () => {
  it("deja pasar un abono exitoso", () => {
    expect(() => exigirAbonoAplicado({ success: true })).not.toThrow();
  });

  it("un 409 charge_already_applied cuenta como éxito", () => {
    expect(() =>
      exigirAbonoAplicado({ success: false, code: "charge_already_applied" }),
    ).not.toThrow();
    expect(() =>
      exigirAbonoAplicado({
        success: false,
        error: { code: "charge_already_applied" },
      }),
    ).not.toThrow();
  });

  it("cualquier otro fallo lanza con el mensaje del backend", () => {
    expect(() =>
      exigirAbonoAplicado({
        success: false,
        code: "payment_required",
        error: { message: "Se requiere ecartpay_order_id del cobro" },
      }),
    ).toThrow("Se requiere ecartpay_order_id del cobro");
  });
});

describe("paySelectedDishes", () => {
  const pagar = () =>
    paymentService.paySelectedDishes({
      dishIds: ["d1", "d2", "d3"],
      paymentMethodId: null,
      ecartpayOrderId: "ec-1",
    });

  it("se detiene en el primer platillo que no se registró", async () => {
    requestWithAuth
      .mockResolvedValueOnce({ success: true })
      .mockResolvedValueOnce({ success: false, error: { message: "boom" } });

    await expect(pagar()).rejects.toThrow("boom");
    expect(requestWithAuth).toHaveBeenCalledTimes(2);
  });

  it("un platillo ya abonado (409) se da por hecho y sigue", async () => {
    requestWithAuth
      .mockResolvedValueOnce({ success: false, code: "charge_already_applied" })
      .mockResolvedValue({ success: true });

    await expect(pagar()).resolves.toMatchObject({ success: true });
    expect(requestWithAuth).toHaveBeenCalledTimes(3);
  });
});
