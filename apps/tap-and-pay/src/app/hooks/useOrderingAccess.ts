"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useRestaurant } from "@/app/context/RestaurantContext";
import { useTable } from "@/app/context/TableContext";
import { useTableNavigation } from "@/app/hooks/useTableNavigation";

const CUENTA_ABIERTA = ["active", "confirmed", "preparing", "ready"];

export const cuentaAbierta = (order: { order_status?: string } | null | undefined) =>
  CUENTA_ABIERTA.includes(order?.order_status ?? "");

// Pedir con el flag de la sucursal: con la cuenta abierta o, con SR, en mesa sin cuenta (abre el folio).
export function canOrder(
  restaurant: { tap_pay_ordering_enabled?: boolean; tap_pay_ordering_opens_folio?: boolean } | null | undefined,
  order: { order_id?: string; order_status?: string } | null | undefined,
) {
  if (restaurant?.tap_pay_ordering_enabled !== true) return false;
  if (order?.order_id) return cuentaAbierta(order);
  return restaurant.tap_pay_ordering_opens_folio === true;
}

// Mesas ya revisadas sin cuenta: las siguientes pantallas no vuelven a esperar la consulta
const checkedTables = new Map<string, number>();
const RECHECK_MS = 30000;

export function useOrderingAccess() {
  const params = useParams();
  const searchParams = useSearchParams();
  const { restaurant, setParams, loading: restaurantLoading } = useRestaurant();
  const { state, setTableNumber, loadTableData } = useTable();
  const { navigateWithTable } = useTableNavigation();
  const tableKey = `${params?.restaurantId}-${params?.branchNumber}-${searchParams.get("table")}`;
  const [checked, setChecked] = useState(() => checkedTables.has(tableKey));

  useEffect(() => {
    const restaurantId = params?.restaurantId as string;
    const branchNumber = params?.branchNumber as string;
    if (restaurantId && branchNumber) setParams({ restaurantId, branchNumber });
  }, [params, setParams]);

  useEffect(() => {
    const table = searchParams.get("table");
    if (table && table !== state.tableNumber) setTableNumber(table);
  }, [searchParams, setTableNumber, state.tableNumber]);

  useEffect(() => {
    if (!state.tableNumber || state.order) return;
    if (Date.now() - (checkedTables.get(tableKey) ?? 0) < RECHECK_MS) return;
    void loadTableData().finally(() => {
      checkedTables.set(tableKey, Date.now());
      setChecked(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadTableData cambia con el estado y recargaría en cadena
  }, [state.tableNumber, state.order, tableKey]);

  const resolved = !!restaurant && !restaurantLoading && (!!state.order || checked);
  const allowed = canOrder(restaurant, state.order);

  useEffect(() => {
    if (resolved && !allowed) navigateWithTable("/order", true);
  }, [resolved, allowed, navigateWithTable]);

  return {
    ready: resolved && allowed,
    restaurant,
    account: state.order,
    tableNumber: state.tableNumber,
  };
}
