"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useMemo, useRef } from "react";
import { useTable } from "@/app/context/TableContext";
import { useTableNavigation } from "@/app/hooks/useTableNavigation";
import { getRestaurantData } from "@/app/utils/restaurantData";
import MenuHeaderBack from "@/app/components/headers/MenuHeaderBack";
import { useModalBackClose } from "@even/ui";
import {
  ChooseAmountTipView,
  EqualSplitView,
  FullBillTipView,
  SelectItemsView,
  type PieceSelection,
  type SelectableDish,
} from "@even/ui/diner";
import { ChevronDown, X } from "lucide-react";
import {
  calculateFlexBillItemCommission,
  calculateFlexBillProportionalCommission,
  resolveTipAmountForTargetDisplay,
  getDisplaySubtotal,
  getDisplaySubtotalForFraction,
  type FlexBillCommissionLineItem,
  type CommissionBreakdown,
} from "@/app/utils/commissionCalculator";
import { useValidateAccess } from "@/app/hooks/useValidateAccess";
import ValidationError from "@/app/components/ValidationError";
import { useRestaurant } from "@/app/context/RestaurantContext";
import {
  computeTipAmount,
  equalShare,
  TABLE_PAYMENT_MINIMUM_AMOUNT as MINIMUM_AMOUNT,
  DEFAULT_TIP_PERCENTAGE,
  withoutHeldAmount,
} from "@even/payments";

export default function TipSelectionPage() {
  const { restaurant: menuRestaurant } = useRestaurant();
  const showImages =
    !!menuRestaurant && menuRestaurant.menu_show_images !== false;
  const t = useTranslations("TipSelectionPage");
  const tc = useTranslations("Common");
  const { validationError, restaurantId, branchNumber } = useValidateAccess();

  const { state, dispatch, loadTableData } = useTable();
  const { navigateWithTable } = useTableNavigation();
  const searchParams = useSearchParams();

  // Establecer tableNumber desde URL si no está en el estado
  useEffect(() => {
    const tableFromUrl = searchParams?.get("table");
    if (tableFromUrl && !state.tableNumber) {
      dispatch({ type: "SET_TABLE_NUMBER", payload: tableFromUrl });
    }
  }, [searchParams, state.tableNumber, dispatch]);
  const restaurantData = getRestaurantData();

  const paymentType = searchParams.get("type") || "full-bill";
  const amount = searchParams.get("amount");
  const userName = searchParams.get("userName");

  const [tipPercentage, setTipPercentage] = useState(DEFAULT_TIP_PERCENTAGE);
  const [customTip, setCustomTip] = useState("");
  const [customPaymentAmount, setCustomPaymentAmount] = useState("");
  // Elegir monto: se topó en el máximo (lo restante)
  const [amountOverMax, setAmountOverMax] = useState(false);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [showTotalModal, setShowTotalModal] = useState(false);
  useModalBackClose(showTotalModal, () => setShowTotalModal(false));
  const [isLoading, setIsLoading] = useState(true);
  const [isNavigating, setIsNavigating] = useState(false);
  const [selectedUserFilter, setSelectedUserFilter] = useState<string>("all");
  const [showUserSelector, setShowUserSelector] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState<{
    top: number;
    right: number;
  } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Calcular posición del dropdown cuando se abre
  useEffect(() => {
    if (showUserSelector && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setDropdownPosition({
        top: rect.bottom + 8, // 8px debajo del botón
        right: window.innerWidth - rect.right,
      });
    } else {
      setDropdownPosition(null);
    }
  }, [showUserSelector]);

  // Recargar datos de la mesa para asegurar montos actualizados
  useEffect(() => {
    const loadData = async () => {
      if (state.tableNumber) {
        // Si no hay datos cargados o están desactualizados, cargar
        if (
          !state.dishOrders ||
          state.dishOrders.length === 0 ||
          !state.tableSummary
        ) {
          setIsLoading(true);
          await loadTableData();
          setIsLoading(false);
        } else {
          setIsLoading(false);
        }
      } else if (!state.tableNumber && !isLoading) {
        // Si no hay número de mesa, mantenerse en loading
      }
    };
    loadData();
  }, [state.tableNumber, state.dishOrders, state.tableSummary]);

  // Inicializar customPaymentAmount para choose-amount
  useEffect(() => {
    if (paymentType === "choose-amount" && amount) {
      setCustomPaymentAmount(amount);
    }
  }, [paymentType, amount]);

  // "Dividir cuenta": N local por comensal; "Tu parte" = total / N (tope: lo que falta).
  // Default: personas activas en la mesa (mín. 2), solo una vez.
  const [equalPeople, setEqualPeople] = useState("2");
  const hasSetDefaultPeopleRef = useRef(false);
  useEffect(() => {
    if (
      paymentType === "equal-shares" &&
      !hasSetDefaultPeopleRef.current &&
      state.activeUsers.length > 0
    ) {
      setEqualPeople(String(Math.max(2, state.activeUsers.length)));
      hasSetDefaultPeopleRef.current = true;
    }
  }, [paymentType, state.activeUsers.length]);
  const equalPeopleCount = Math.max(2, parseInt(equalPeople) || 2);

  // Calcular totales usando tableSummary si está disponible
  const dishOrders = Array.isArray(state.dishOrders) ? state.dishOrders : [];

  // Platillos no pagados y pagados
  const unpaidDishes = dishOrders.filter(
    (dish) => dish.payment_status === "not_paid" || !dish.payment_status,
  );
  const paidDishes = dishOrders.filter(
    (dish) => dish.payment_status === "paid",
  );

  // Obtener usuarios únicos de platillos no pagados
  const unpaidUsersSet = new Set(
    unpaidDishes.map((dish) => dish.guest_name).filter(Boolean),
  );
  const unpaidUsers = Array.from(unpaidUsersSet);

  // En la selección se ven todos; los pagados quedan marcados y sin poder elegirse
  const filteredDishes =
    selectedUserFilter === "all"
      ? dishOrders
      : dishOrders.filter((dish) => dish.guest_name === selectedUserFilter);

  // Usar tableSummary.data.data si está disponible, sino calcular desde dishOrders
  const tableTotalPrice =
    state.tableSummary?.data?.data?.total_amount ||
    dishOrders.reduce((sum, dish) => sum + (dish.total_price || 0), 0);

  const paidAmount =
    state.tableSummary?.data?.data?.paid_amount ||
    paidDishes.reduce((sum, dish) => sum + (dish.total_price || 0), 0);

  const unpaidAmount =
    state.tableSummary?.data?.data?.remaining_amount ||
    unpaidDishes.reduce((sum, dish) => sum + (dish.total_price || 0), 0);

  // Versiones para mostrar en pantalla (comisión ya incrustada) — nunca se
  // usan para calcular baseAmount/getPaymentAmount, solo para que estas
  // líneas informativas cuadren contra "Tu parte"/"Total" de abajo.
  const displayTableTotalPrice = dishOrders.reduce(
    (sum, dish) => sum + (dish.total_display_price ?? dish.total_price ?? 0),
    0,
  );
  // paidDishes solo cubre pagos atados a platillos específicos — un pago
  // genérico (full-bill/choose-amount/"Dividir cuenta") no marca ningún
  // dish_order como paid, así que sumar solo paidDishes deja esto en $0
  // aunque tableSummary.paid_amount ya refleje el pago real. Se prorratea
  // el paidAmount real sobre el total ya inflado, igual que en
  // payment-options/page.tsx.
  const displayPaidAmount =
    tableTotalPrice > 0
      ? Math.min(
          displayTableTotalPrice * (paidAmount / tableTotalPrice),
          displayTableTotalPrice,
        )
      : 0;
  const displayUnpaidAmount = Math.max(
    displayTableTotalPrice - displayPaidAmount,
    0,
  );
  // Mismo criterio que getPaymentAmount() para "select-items", pero con el
  // precio inflado — para que el aviso de "excede lo que falta" muestre el
  // mismo espacio de números que "Restante por pagar".
  const displaySelectedItemsAmount = selectedItems.reduce((sum, itemId) => {
    const dish = unpaidDishes.find((d) => d.dish_order_id === itemId);
    return sum + (dish?.total_display_price ?? dish?.total_price ?? 0);
  }, 0);

  // Red de seguridad: si ya no queda nada pendiente por pagar en la mesa
  // (link viejo, ya se pagó todo por fuera mientras se elegía la propina,
  // etc.) no hay nada que confirmar acá — se manda al usuario de vuelta
  // al menú.
  useEffect(() => {
    if (!isLoading && unpaidAmount <= 0) {
      navigateWithTable("/menu", true);
    }
  }, [isLoading, unpaidAmount, navigateWithTable]);

  // Platillos del usuario actual no pagados
  const currentUserUnpaidDishes = dishOrders.filter(
    (dish) =>
      dish.guest_name === userName &&
      (dish.payment_status === "not_paid" || !dish.payment_status),
  );

  const currentUserUnpaidAmount = currentUserUnpaidDishes.reduce(
    (sum, dish) => {
      return sum + (dish.total_price || 0);
    },
    0,
  );

  // Lo que otro comensal está pagando con Apple/Google Pay no se puede pagar
  const montoApartado = state.tableSummary?.data?.data?.monto_apartado || 0;
  const sinApartado = (monto: number) => withoutHeldAmount(monto, montoApartado);

  const getPaymentAmount = () => {
    switch (paymentType) {
      case "full-bill":
        // Usar el monto restante actual de tableSummary, no el unpaidAmount calculado al cargar
        return sinApartado(
          state.tableSummary?.data?.data?.remaining_amount || unpaidAmount,
        );
      case "user-items":
        return currentUserUnpaidAmount;
      case "equal-shares": {
        const remaining = sinApartado(
          state.tableSummary?.data?.data?.remaining_amount ?? 0,
        );
        return equalShare(tableTotalPrice, equalPeopleCount, remaining);
      }
      case "choose-amount": {
        // El cliente escribe un monto en "espacio inflado" (lo que ve como
        // "Restante por pagar"/"Máximo" en pantalla) — se convierte a la
        // porción real equivalente, que es lo que getPaymentAmount debe
        // devolver para que el resto del cálculo de comisión funcione.
        if (!customPaymentAmount) return 0;
        const typed = parseFloat(customPaymentAmount);
        if (!typed || displayUnpaidAmount <= 0) return 0;
        return (typed / displayUnpaidAmount) * unpaidAmount;
      }
      case "select-items":
        return selectedItems.reduce((sum, itemId) => {
          const dish = unpaidDishes.find((d) => d.dish_order_id === itemId);
          return sum + (dish?.total_price || 0);
        }, 0);
      default:
        return amount ? parseFloat(amount) : 0;
    }
  };

  const baseAmount = getPaymentAmount();
  const currentRemainingAmount =
    state.tableSummary?.data?.data?.remaining_amount || unpaidAmount;
  const maxAllowedAmount = sinApartado(currentRemainingAmount);

  // Ítems reales que cubre este pago — la franja de comisión se calcula por
  // ítem, no por el total. Esto es solo un preview: el backend recalcula
  // desde dish_order al crear la transacción, así que una pequeña
  // diferencia de redondeo aquí no afecta lo que realmente se cobra.
  const commissionItems: FlexBillCommissionLineItem[] = useMemo(() => {
    const toLineItem = (d: (typeof unpaidDishes)[number]) => ({
      price: d.price || 0,
      extraPrice: d.extra_price || 0,
      quantity: d.quantity || 1,
    });
    if (paymentType === "select-items") {
      return unpaidDishes
        .filter((d) => selectedItems.includes(d.dish_order_id))
        .map(toLineItem);
    }
    if (paymentType === "user-items") {
      return currentUserUnpaidDishes.map(toLineItem);
    }
    // full-bill, equal-shares, choose-amount: base sobre todos los pendientes
    return unpaidDishes.map(toLineItem);
  }, [paymentType, unpaidDishes, selectedItems, currentUserUnpaidDishes]);

  // Fracción de la mesa que representa este pago — 1 para select-items/
  // user-items (se conocen los ítems exactos). full-bill NO siempre es 1:
  // si ya hubo un pago genérico previo (choose-amount/"Dividir cuenta"),
  // ningún dish_order quedó marcado como paid, así que "unpaidDishes" sigue
  // trayendo TODOS los platillos — hay que prorratear contra baseAmount
  // (que para full-bill ya es el remaining_amount real de tableSummary, ver
  // getPaymentAmount) para no volver a cobrar lo ya pagado. Mismo criterio
  // que equal-shares/choose-amount, mismo que ahora usa el backend en
  // computeFlexBillAmountDue.
  const paymentFraction = useMemo(() => {
    if (paymentType === "select-items" || paymentType === "user-items") {
      return 1;
    }
    const { baseAmount: realBase } = calculateFlexBillItemCommission(
      commissionItems,
      0,
    );
    return realBase > 0 ? Math.min(Math.max(baseAmount / realBase, 0), 1) : 0;
  }, [paymentType, commissionItems, baseAmount]);

  // Arma el breakdown real de comisión para una propina dada, según el tipo
  // de pago — se reutiliza tal cual para resolver la propina real y para
  // el breakdown final.
  const computeCommissionsForTip = (tip: number): CommissionBreakdown => {
    if (paymentType === "select-items" || paymentType === "user-items") {
      return calculateFlexBillItemCommission(commissionItems, tip);
    }
    return calculateFlexBillProportionalCommission(
      commissionItems,
      paymentFraction,
      tip,
    );
  };

  // Subtotal fijo — consumo + su propia comisión, redondeado por ítem (ver
  // getDisplaySubtotal). No se mueve cuando el cliente cambia cuánto
  // quiere dar de propina; la propina absorbe la comisión adicional que
  // genera (ver resolveTipAmountForTargetDisplay).
  const displaySubtotal = useMemo(() => {
    if (paymentType === "select-items" || paymentType === "user-items") {
      return getDisplaySubtotal(commissionItems);
    }
    return getDisplaySubtotalForFraction(commissionItems, paymentFraction);
  }, [paymentType, commissionItems, paymentFraction]);

  // Cuánto quiere ver el cliente como "Propina" — el % elegido se calcula
  // sobre el subtotal fijo (no sobre el consumo real oculto), y "Otro" es
  // literal lo que tecleó.
  const targetDisplayPropina = useMemo(() => {
    if (customTip && parseFloat(customTip) > 0) {
      return parseFloat(customTip);
    }
    return computeTipAmount(displaySubtotal, tipPercentage);
  }, [customTip, displaySubtotal, tipPercentage]);

  // Propina real que hay que mandar al cálculo para que el residuo
  // (Total - Subtotal fijo) cierre exacto contra lo que el cliente eligió
  // ver.
  const tipAmount = useMemo(
    () =>
      resolveTipAmountForTargetDisplay(
        computeCommissionsForTip,
        displaySubtotal,
        targetDisplayPropina,
      ),
    [
      targetDisplayPropina,
      displaySubtotal,
      paymentType,
      commissionItems,
      baseAmount,
    ],
  );

  const rawCommissions = useMemo(
    () => computeCommissionsForTip(tipAmount),
    [paymentType, commissionItems, tipAmount, baseAmount],
  );

  // Sin propina, Total debe ser exactamente el Subtotal fijo — pero
  // computeCommissionsForTip(0) puede diferir de displaySubtotal por un
  // centavo: usa una tasa combinada sobre el crudo sin redondear y redondea
  // una sola vez al final, mientras displaySubtotal redondea por ítem (ver
  // comentario en getDisplaySubtotal). Sin esto, "0%" mostraba una
  // "propina fantasma" de $0.01. Mismo fix que CashPaymentModal.tsx en
  // even-crew.
  const commissions = useMemo(() => {
    if (
      tipAmount === 0 &&
      rawCommissions.totalAmountCharged !== displaySubtotal
    ) {
      return {
        ...rawCommissions,
        evenClientCharge:
          Math.round(
            (rawCommissions.evenClientCharge -
              (rawCommissions.totalAmountCharged - displaySubtotal)) *
              100,
          ) / 100,
        totalAmountCharged: displaySubtotal,
      };
    }
    return rawCommissions;
  }, [rawCommissions, tipAmount, displaySubtotal]);

  // Extraer valores calculados
  const {
    baseAmount: realBaseAmount, // consumo real sin comisión — para base_amount del backend
    totalAmountCharged: paymentAmount,
  } = commissions;

  // Lo que se muestra como "+ Propina" — el residuo real (Total - Subtotal
  // fijo), que por construcción coincide con lo que el cliente eligió ver.
  const displayPropina =
    Math.round((paymentAmount - displaySubtotal) * 100) / 100;

  // Validación de compra mínima - usar el total con propina, comisiones, etc.
  const isUnderMinimum = paymentAmount < MINIMUM_AMOUNT;

  // "Seleccionar artículos" sumaba el precio nominal de los platillos elegidos
  // sin límite — si algo ya pagó parte de la mesa por fuera (cash/terminal de
  // even-crew, "Elegir monto"), esa suma podía superar lo que en verdad falta.
  // Tolerancia de 1 centavo: baseAmount (suma de dish.total_price) y
  // maxAllowedAmount (remaining_amount del RPC de la mesa) se calculan por
  // caminos distintos y pueden diferir por redondeo aunque en pantalla se
  // vean iguales — sin esto, seleccionar TODOS los platillos pendientes
  // podía disparar el aviso de "excede lo que falta" sin razón real.
  const selectItemsExceedsRemaining =
    paymentType === "select-items" && baseAmount > maxAllowedAmount + 0.01;

  const handleTipPercentage = (percentage: number) => {
    setTipPercentage(percentage);
    setCustomTip("");
  };

  const handleCustomTipChange = (value: string) => {
    setCustomTip(value);
    setTipPercentage(0);
  };

  // Lo que se puede pagar ahora, en los números que ve el comensal
  const displayAvailable =
    Math.round(sinApartado(displayUnpaidAmount) * 100) / 100;

  // Elegir monto: solo números con 2 decimales; si pasa de lo restante se topa
  const handleAmountChange = (value: string) => {
    const [entero, ...resto] = value.replace(/[^0-9.]/g, "").split(".");
    const limpio = resto.length
      ? `${entero}.${resto.join("").slice(0, 2)}`
      : entero;
    const overMax = (parseFloat(limpio) || 0) - displayAvailable > 0.005;
    setCustomPaymentAmount(overMax ? displayAvailable.toFixed(2) : limpio);
    setAmountOverMax(overMax);
  };

  // FlexBill cobra platillos completos: elegir uno es elegir todas sus piezas
  const selectableDishes: SelectableDish[] = filteredDishes.map((dish) => {
    const quantity = dish.quantity || 1;
    return {
      id: dish.dish_order_id,
      item: dish.item,
      quantity,
      price: (dish.total_display_price ?? dish.total_price ?? 0) / quantity,
      extra_price: 0,
      images: dish.images,
      payment_status: dish.payment_status,
      note: dish.guest_name,
      blocked: baseAmount + (dish.total_price || 0) > maxAllowedAmount + 0.01,
    };
  });
  const selection: PieceSelection = Object.fromEntries(
    selectedItems.map((id) => {
      const dish = dishOrders.find((d) => d.dish_order_id === id);
      return [id, Array.from({ length: dish?.quantity || 1 }, (_, i) => i)];
    }),
  );
  const handleSelectionChange = (next: PieceSelection) =>
    setSelectedItems(Object.keys(next).filter((id) => next[id].length > 0));

  const tipPickerProps = {
    tipPercentage,
    customTip,
    onTipPercentage: handleTipPercentage,
    onCustomTipChange: handleCustomTipChange,
  };

  const handleContinueToCardSelection = () => {
    setIsNavigating(true);
    const queryParams = new URLSearchParams({
      type: paymentType,
      amount: paymentAmount.toString(), // Total cobrado al cliente
      baseAmount: realBaseAmount.toString(), // Consumo real, sin comisión — para base_amount del backend
      tipAmount: tipAmount.toString(), // Propina real (resuelta) — para tip_amount del backend
      ...(userName && { userName }),
      ...(paymentType === "select-items" && {
        selectedItems: selectedItems.join(","),
      }),
    });

    navigateWithTable(`/card-selection?${queryParams.toString()}`);
  };

  // Mostrar error de validación si existe
  if (validationError) {
    return <ValidationError errorType={validationError as any} />;
  }

  if (isLoading) {
    return (
      <div className="min-h-dvh brand-evergreen flex flex-col">
        <div className="relative z-50 shrink-0">
          <MenuHeaderBack
            restaurant={restaurantData}
            tableNumber={state.tableNumber}
          />
        </div>

        <div className="px-6 md:px-10 pt-2 flex flex-col gap-3 animate-pulse">
          <div className="h-4 w-16 rounded-full bg-white/20" />
          <div className="h-7 w-48 rounded-full bg-white/20" />
          <div className="h-16 w-56 rounded-2xl bg-white/20 mt-24" />
        </div>

        <div className="w-full flex-1 flex flex-col justify-end">
          <div className="fixed bottom-0 left-0 right-0 z-50 flex justify-center">
            <div className="flex flex-col relative px-4 md:px-6 lg:px-8 w-full">
              <div className="bg-white rounded-t-4xl relative z-10 flex flex-col pt-5 md:pt-6 lg:pt-8 pb-4 md:pb-5">
                <div className="space-y-3 md:space-y-4 lg:space-y-5 px-8 md:px-10 lg:px-12 animate-pulse">
                  {/* Skeleton del resumen */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <div className="h-4 bg-tone-200 rounded w-28"></div>
                      <div className="h-4 bg-tone-200 rounded w-20"></div>
                    </div>
                    <div className="flex justify-between items-center">
                      <div className="h-4 bg-tone-200 rounded w-36"></div>
                      <div className="h-4 bg-tone-200 rounded w-20"></div>
                    </div>
                  </div>

                  {/* Skeleton de propina */}
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <div className="h-4 bg-tone-200 rounded w-16"></div>
                      <div className="grid grid-cols-4 gap-2 flex-1">
                        {[1, 2, 3, 4].map((i) => (
                          <div
                            key={i}
                            className="h-7 bg-tone-200 rounded-full"
                          ></div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Skeleton del total */}
                  <div className="border-t border-tone-200 pt-4">
                    <div className="w-full flex gap-3 justify-between">
                      <div className="flex flex-col justify-center">
                        <div className="h-3 bg-tone-200 rounded w-20 mb-1"></div>
                        <div className="h-8 bg-tone-200 rounded w-28"></div>
                      </div>
                      <div className="h-9 md:h-10 lg:h-11 bg-tone-300 rounded-full w-28"></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`brand-evergreen flex flex-col ${
        paymentType === "select-items" ? "h-dvh overflow-hidden" : "min-h-dvh"
      }`}
    >
      <div className="relative z-50 shrink-0">
        <MenuHeaderBack
          restaurant={restaurantData}
          tableNumber={state.tableNumber}
        />
      </div>

      {paymentType === "equal-shares" ? (
        <EqualSplitView
          {...tipPickerProps}
          tableNumber={state.tableNumber}
          remaining={displayTableTotalPrice}
          share={displaySubtotal}
          people={equalPeopleCount}
          onPeopleChange={(n) => setEqualPeople(String(n))}
          tipAmount={displayPropina}
          total={paymentAmount}
          isUnderMinimum={isUnderMinimum}
          disabled={baseAmount <= 0 || isUnderMinimum}
          loading={isNavigating}
          onContinue={handleContinueToCardSelection}
        />
      ) : paymentType === "choose-amount" ? (
        <ChooseAmountTipView
          {...tipPickerProps}
          tableNumber={state.tableNumber}
          tableTotal={displayTableTotalPrice}
          paidAmount={displayPaidAmount}
          remaining={displayAvailable}
          amount={customPaymentAmount}
          onAmountChange={handleAmountChange}
          amountOverMax={amountOverMax}
          baseAmount={parseFloat(customPaymentAmount) || 0}
          tipAmount={displayPropina}
          total={paymentAmount}
          isUnderMinimum={isUnderMinimum}
          onShowBreakdown={() => setShowTotalModal(true)}
          onContinue={handleContinueToCardSelection}
        />
      ) : paymentType === "select-items" ? (
        <SelectItemsView
          {...tipPickerProps}
          tableNumber={state.tableNumber}
          dishes={selectableDishes}
          selection={selection}
          onSelectionChange={handleSelectionChange}
          showImages={showImages}
          allowPieces={false}
          headerSlot={
            unpaidUsers.length > 1 && (
              <button
                ref={buttonRef}
                type="button"
                aria-expanded={showUserSelector}
                onClick={() => setShowUserSelector(!showUserSelector)}
                className="h-9 max-w-40 px-4 rounded-full bg-white/20 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
              >
                <span className="truncate">
                  {selectedUserFilter === "all"
                    ? t("allUsersFilter")
                    : selectedUserFilter}
                </span>
                <ChevronDown
                  aria-hidden
                  className={`size-4 shrink-0 transition-transform ${showUserSelector ? "rotate-180" : ""}`}
                />
              </button>
            )
          }
          remaining={displayAvailable}
          baseAmount={displaySelectedItemsAmount}
          tipAmount={displayPropina}
          total={paymentAmount}
          isUnderMinimum={isUnderMinimum}
          exceedsRemaining={selectItemsExceedsRemaining}
          heldAmount={montoApartado}
          onShowBreakdown={() => setShowTotalModal(true)}
          onContinue={handleContinueToCardSelection}
        />
      ) : (
        <FullBillTipView
          {...tipPickerProps}
          tableNumber={state.tableNumber}
          paidAmount={paymentType === "full-bill" ? displayPaidAmount : 0}
          remaining={displaySubtotal}
          tipAmount={displayPropina}
          total={paymentAmount}
          isUnderMinimum={isUnderMinimum}
          onContinue={handleContinueToCardSelection}
        />
      )}

      {/* Dropdown de selección de usuario */}
      {showUserSelector &&
        paymentType === "select-items" &&
        dropdownPosition && (
          <>
            {/* Fondo para cerrar */}
            <div
              className="fixed inset-0"
              style={{ zIndex: 99998 }}
              onClick={() => setShowUserSelector(false)}
            />

            {/* Dropdown menu */}
            <div
              className="fixed bg-white rounded-lg shadow-xl w-48 overflow-hidden"
              style={{
                zIndex: 99999,
                top: `${dropdownPosition.top}px`,
                right: `${dropdownPosition.right}px`,
              }}
            >
              <button
                onClick={() => {
                  setSelectedUserFilter("all");
                  setShowUserSelector(false);
                }}
                className={`w-full text-left px-4 py-2.5 transition-colors ${
                  selectedUserFilter === "all"
                    ? "bg-even-grass text-even-evergreen"
                    : "text-tone-700 hover:bg-tone-50"
                }`}
              >
                <span className="text-sm font-medium">
                  {t("allUsersFilter")}
                </span>
              </button>
              {unpaidUsers.map((user) => (
                <button
                  key={user}
                  onClick={() => {
                    setSelectedUserFilter(user);
                    setShowUserSelector(false);
                  }}
                  className={`w-full text-left px-4 py-2.5 transition-colors ${
                    selectedUserFilter === user
                      ? "bg-even-grass text-even-evergreen"
                      : "text-tone-700 hover:bg-tone-50"
                  }`}
                >
                  <span className="text-sm font-medium capitalize">{user}</span>
                </button>
              ))}
            </div>
          </>
        )}

      {/* Modal de resumen del total */}
      {showTotalModal && (
        <div
          className="fixed inset-0 flex items-end justify-center backdrop-blur-sm"
          style={{ zIndex: 99999 }}
        >
          {/* Fondo */}
          <div
            className="absolute inset-0 bg-black/20"
            onClick={() => setShowTotalModal(false)}
          ></div>

          {/* Modal */}
          <div className="relative bg-white rounded-t-4xl w-full mx-4 md:mx-6 lg:mx-8">
            {/* Titulo */}
            <div className="px-6 pt-4 md:px-8 lg:px-10 md:pt-6 lg:pt-8">
              <div className="flex items-center justify-between pb-4 border-b border-stroke">
                <h3 className="text-lg md:text-xl lg:text-2xl font-semibold text-black">
                  {t("totalSummaryTitle")}
                </h3>
                <button
                  onClick={() => setShowTotalModal(false)}
                  className="p-1 hover:bg-tone-100 rounded-full transition-colors cursor-pointer"
                >
                  <X className="size-5 text-tone-500" />
                </button>
              </div>
            </div>

            {/* Contenido */}
            <div className="px-6 py-4 md:px-8 lg:px-10 md:py-6 lg:py-8">
              <p className="text-black mb-4 text-base md:text-lg lg:text-xl">
                {t("breakdownIntro")}
              </p>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-black font-medium text-base md:text-lg lg:text-xl">
                    +{" "}
                    {paymentType === "full-bill"
                      ? t("consumptionLabel")
                      : paymentType === "select-items"
                        ? t("itemsLabel")
                        : paymentType === "equal-shares"
                          ? t("yourShareLabel").replace(":", "")
                          : paymentType === "choose-amount"
                            ? t("yourAmountLabel").replace(":", "")
                            : t("yourShareLabel").replace(":", "")}
                  </span>
                  <span className="text-black font-medium text-base md:text-lg lg:text-xl">
                    ${displaySubtotal.toFixed(2)} MXN
                  </span>
                </div>
                {displayPropina > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-black font-medium text-base md:text-lg lg:text-xl">
                      {t("tipLabelPrefix")}
                    </span>
                    <span className="text-black font-medium text-base md:text-lg lg:text-xl">
                      ${displayPropina.toFixed(2)} MXN
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
