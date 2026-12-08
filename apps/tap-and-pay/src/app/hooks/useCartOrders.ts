"use client";

import { useEffect, useState } from "react";
import { cartOrderService } from "@/app/services/cartOrder.service";
import type { CartOrder } from "@/app/types/menu";

const REFRESH_MS = 20000;

// Pedidos del carrito de la cuenta (toda la mesa), con refresco periódico.
export function useCartOrders(tapPayOrderId: string | undefined, enabled: boolean) {
  return useCartOrdersConEstado(tapPayOrderId, enabled).pedidos;
}

// Igual, y además dice si ya llegó la primera respuesta para esa cuenta
export function useCartOrdersConEstado(tapPayOrderId: string | undefined, enabled: boolean) {
  const [pedidos, setPedidos] = useState<CartOrder[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);

  useEffect(() => {
    if (!tapPayOrderId || !enabled) return;
    let vivo = true;
    const cargar = () =>
      cartOrderService
        .listByAccount(tapPayOrderId)
        .then((data) => vivo && setPedidos(data))
        .catch(() => {})
        .finally(() => vivo && setCargadoPara(tapPayOrderId));
    void cargar();
    const id = setInterval(cargar, REFRESH_MS);
    return () => {
      vivo = false;
      clearInterval(id);
    };
  }, [tapPayOrderId, enabled]);

  if (!tapPayOrderId || !enabled) return { pedidos: [] as CartOrder[], cargados: true };
  return {
    pedidos: pedidos.filter(
      (p) => p.tap_pay_order_id === tapPayOrderId && p.order_status !== "cancelled",
    ),
    cargados: cargadoPara === tapPayOrderId,
  };
}
