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

export function useOrderingAccess() {
  const params = useParams();
  const searchParams = useSearchParams();
  const { restaurant, setParams, loading: restaurantLoading } = useRestaurant();
  const { state, setTableNumber, loadTableData } = useTable();
  const { navigateWithTable } = useTableNavigation();
  const [checked, setChecked] = useState(false);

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
    if (!state.tableNumber || state.order || checked) return;
    void loadTableData().finally(() => setChecked(true));
  }, [state.tableNumber, state.order, checked, loadTableData]);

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
