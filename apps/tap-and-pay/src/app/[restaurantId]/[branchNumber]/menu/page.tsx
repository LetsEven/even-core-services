"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { MenuSkeleton } from "@/app/components/UI/Skeletons";
import MenuView from "@/app/components/menu/MenuView";
import { useOrderingAccess } from "@/app/hooks/useOrderingAccess";
import { cartOrderService } from "@/app/services/cartOrder.service";
import { orderService } from "@/app/services/order.service";
import type { TableDish } from "@/app/components/menu/ReorderModal";
import type { MenuSection } from "@/app/types/menu";

const soloDisponibles = (secciones: MenuSection[]) =>
  secciones
    .map((s) => ({ ...s, items: (s.items || []).filter((i) => i.is_available !== false) }))
    .filter((s) => s.items.length > 0);

export default function MenuPage() {
  const params = useParams();
  const { ready, restaurant, account, tableNumber } = useOrderingAccess();
  const [menu, setMenu] = useState<MenuSection[] | null>(() => {
    const enMemoria = cartOrderService.menuEnMemoria(
      Number(params.restaurantId),
      Number(params.branchNumber),
    );
    return enMemoria ? soloDisponibles(enMemoria) : null;
  });
  // La cuenta ya está cargada: el globito no espera otra petición
  const [tableDishes, setTableDishes] = useState<TableDish[]>(
    () => (account?.items || []) as unknown as TableDish[],
  );

  // El menú se pide desde el inicio, sin esperar a validar la mesa
  useEffect(() => {
    // Ya arrancó con el menú en memoria: no se vuelve a pintar
    if (cartOrderService.menuEnMemoria(Number(params.restaurantId), Number(params.branchNumber))) return;
    cartOrderService
      .getMenu(Number(params.restaurantId), Number(params.branchNumber))
      .then((secciones) => setMenu(soloDisponibles(secciones)))
      .catch(() => setMenu([]));
  }, [params.restaurantId, params.branchNumber]);

  // Platillos de toda la mesa para "Reordenar": los de la cuenta y los de pedidos del carrito
  useEffect(() => {
    if (!ready || !account?.order_id) return;
    const cuentaId = account.order_id;
    Promise.all([
      orderService.getOrderById(cuentaId).then((r) => (r.success && r.data?.items) || []),
      cartOrderService.listByAccount(cuentaId).then((ps) => ps.flatMap((p) => p.dish_order)),
    ])
      .then(([deCuenta, deCarrito]) => {
        // Un pedido que entró al folio ya viene en la cuenta: no se cuenta dos veces
        const enCuenta = new Set(deCuenta.map((d: { id: string }) => d.id));
        const aparte = deCarrito.filter((d) => !enCuenta.has(d.id));
        setTableDishes([...deCuenta, ...aparte] as unknown as TableDish[]);
      })
      .catch(() => {});
  }, [ready, account?.order_id]);

  if (!ready || !restaurant || menu === null)
    return <MenuSkeleton showImages={restaurant?.menu_show_images !== false} />;

  return (
    <MenuView
      restaurant={restaurant}
      menu={menu}
      tableNumber={tableNumber ?? undefined}
      tableDishes={tableDishes}
    />
  );
}
