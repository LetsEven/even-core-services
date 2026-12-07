import type { CartOrder } from "@/app/types/menu";

type ConPedido = { cartOrder?: { paidBy: string | null } };

// Pedidos de "+ Pedir" en la cuenta: los que entraron al folio del POS ya vienen
// en los platillos y el total; los que quedaron aparte se agregan solo en pantalla.
export function platillosConPedidos<T extends { id: string }>(
  dishes: T[],
  cartOrders: CartOrder[],
): { dishes: (T & ConPedido)[]; totalAparte: number } {
  const pagadoPor = new Map<string, string | null>();
  const aparte: CartOrder[] = [];
  for (const pedido of cartOrders) {
    const enLaCuenta =
      !!pedido.pos_sync_status && pedido.pos_sync_status !== "not_applicable";
    if (enLaCuenta) {
      for (const d of pedido.dish_order)
        pagadoPor.set(d.id, pedido.customer_name);
    } else {
      aparte.push(pedido);
    }
  }

  const deLaCuenta = dishes.map((d) =>
    pagadoPor.has(d.id)
      ? { ...d, cartOrder: { paidBy: pagadoPor.get(d.id) ?? null } }
      : d,
  );
  const separados = aparte.flatMap((p) =>
    p.dish_order.map(
      (d) =>
        ({
          ...d,
          price: Number(d.price),
          extra_price: Number(d.extra_price || 0),
          images: d.images || [],
          payment_status: "paid",
          guest_name: p.customer_name,
          cartOrder: { paidBy: p.customer_name },
        }) as unknown as T & ConPedido,
    ),
  );
  const totalAparte =
    Math.round(
      aparte.reduce((s, p) => s + Number(p.total_amount || 0), 0) * 100,
    ) / 100;

  return { dishes: [...deLaCuenta, ...separados], totalAparte };
}
