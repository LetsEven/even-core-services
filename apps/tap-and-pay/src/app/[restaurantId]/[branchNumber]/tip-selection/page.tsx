"use client";

import { useSearchParams, useParams } from "next/navigation";
import { useEffect, useState, useMemo, useRef } from "react";
import { useTable } from "@/app/context/TableContext";
import { useTableNavigation } from "@/app/hooks/useTableNavigation";
import { useRestaurant } from "@/app/context/RestaurantContext";
import { useCartOrders } from "@/app/hooks/useCartOrders";
import { platillosConPedidos } from "@/app/utils/cartOrderDishes";
import MenuHeader from "@/app/components/headers/MenuHeader";
import EqualSplitView from "@/app/components/EqualSplitView";
import {
  ChooseAmountTipView,
  FullBillTipView,
} from "@/app/components/PayTipViews";
import { X } from "lucide-react";
import SelectItemsView, {
  type PieceSelection,
} from "@/app/components/SelectItemsView";
import { encodeSelection } from "@/app/utils/itemSelection";
import { orderService } from "@/app/services/order.service";
import { calculateCommissions } from "@/app/utils/commissionCalculator";
import { equalShare } from "@even/payments";
import { useModalBackClose } from "@/app/hooks/useModalBackClose";
import { useTranslations } from "next-intl";

export default function TipSelectionPage() {
  const t = useTranslations("TipSelectionPage");
  const tc = useTranslations("Common");
  const searchParams = useSearchParams();
  const params = useParams();
  const { state, setTableNumber, loadTableData } = useTable();
  const { tableNumber, navigateWithTable } = useTableNavigation();
  const { setParams, params: restaurantParams, restaurant } = useRestaurant();
  const showImages = !!restaurant && restaurant.menu_show_images !== false;

  const paymentType = searchParams.get("type") || "full-bill";
  const amount = searchParams.get("amount");

  const [tipPercentage, setTipPercentage] = useState(15);
  const [customTip, setCustomTip] = useState("");
  const [customPaymentAmount, setCustomPaymentAmount] = useState("");
  const [selectedPieces, setSelectedPieces] = useState<PieceSelection>({});
  // "Dividir cuenta": N local por comensal; "Tu parte" = restante / N.
  const [equalPeople, setEqualPeople] = useState("2");
  const [splitStatus, setSplitStatus] = useState<any>(null);
  const [showTotalModal, setShowTotalModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showCustomTipInput, setShowCustomTipInput] = useState(false);
  // Elegir monto: se topó en el máximo (lo restante)
  const [amountOverMax, setAmountOverMax] = useState(false);

  const loadSplitStatus = async () => {
    if (!state.order?.order_id) return;

    try {
      const response = await orderService.getSplitPaymentStatus(
        state.order.order_id,
      );
      if (response.success && response.data) {
        setSplitStatus(response.data);
      } else {
        setSplitStatus(null);
      }
    } catch (error) {
      console.error("Error loading split status:", error);
      setSplitStatus(null);
    }
  };

  // Establecer restaurantId y branchNumber desde los path params
  useEffect(() => {
    const restaurantId = params?.restaurantId as string;
    const branchNumber = params?.branchNumber as string;

    if (restaurantId && branchNumber) {
      setParams({
        restaurantId,
        branchNumber,
      });
    }
  }, [params, setParams]);

  // Establecer el número de mesa desde los query params
  useEffect(() => {
    const tableParam = searchParams.get("table");
    if (tableParam && tableParam !== state.tableNumber) {
      setTableNumber(tableParam);
    }
  }, [searchParams, setTableNumber, state.tableNumber]);

  // Recargar datos de la mesa
  useEffect(() => {
    const loadData = async () => {
      if (!tableNumber) {
        return;
      }

      if (!restaurantParams?.restaurantId || !restaurantParams?.branchNumber) {
        return;
      }

      if (!state.order) {
        setIsLoading(true);
        await loadTableData();
        await loadSplitStatus();
        setIsLoading(false);
      } else if (state.order?.order_id) {
        if (!state.order.items || state.order.items.length === 0) {
          setIsLoading(true);
          await loadTableData();
          await loadSplitStatus();
          setIsLoading(false);
        } else {
          await loadSplitStatus();
          setIsLoading(false);
        }
      }
    };
    loadData();
  }, [tableNumber, state.order, restaurantParams]);

  // Inicializar customPaymentAmount para choose-amount
  useEffect(() => {
    if (paymentType === "choose-amount" && amount) {
      setCustomPaymentAmount(amount);
    }
  }, [paymentType, amount]);

  // Default de "Dividir cuenta": cantidad de personas activas en la mesa
  // (mínimo 2). Solo se aplica una vez, para no pisar si el usuario ya lo editó.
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

  // Red de seguridad: si al terminar de cargar no queda nada pendiente por
  // pagar (cuenta ya saldada / sin orden activa — link viejo, navegación
  // stale, etc.), no hay nada que hacer en esta pantalla, así que se manda
  // de vuelta a la cuenta de la mesa.
  useEffect(() => {
    if (isLoading) return;
    if (!state.order || (state.order.remaining_amount ?? 0) <= 0) {
      navigateWithTable("/order", true);
    }
  }, [isLoading, state.order, navigateWithTable]);

  // El back gesto/botón del dispositivo cierra este modal en vez de salir
  // de la página.
  useModalBackClose(showTotalModal, () => setShowTotalModal(false));

  const cartOrders = useCartOrders(
    state.order?.order_id,
    !!restaurant?.tap_pay_ordering_enabled,
  );
  const accountDishes = state.order?.items || [];
  // Lista con los pedidos de "+ Pedir" marcados como pagados (los aparte solo se muestran)
  const { dishes: listedDishes } = useMemo(
    () => platillosConPedidos(accountDishes, cartOrders),
    [accountDishes, cartOrders],
  );
  const dishes = accountDishes;

  const unpaidDishes = dishes.filter(
    (dish) => dish.payment_status === "not_paid" || !dish.payment_status,
  );

  // Usar los totales de la orden directamente (incluye todos los métodos de pago)
  const tableTotalPrice =
    state.order?.total_amount ||
    dishes.reduce(
      (sum, dish) => sum + (dish.price + dish.extra_price) * dish.quantity,
      0,
    );

  // paid_amount de la orden incluye pagos por todos los métodos
  const paidAmount = state.order?.paid_amount || 0;

  // Lo que otro comensal está pagando con Apple/Google Pay no se puede pagar
  const montoApartado = state.order?.monto_apartado || 0;

  // remaining_amount de la orden es lo que falta por pagar
  const unpaidAmount = Math.max(
    (state.order?.remaining_amount || tableTotalPrice - paidAmount) -
      montoApartado,
    0,
  );

  // Dividir cuenta: los pedidos de "+ Pedir" ya en el folio vienen pagados, no se reparten
  const totalPedidosEnFolio = listedDishes.reduce(
    (sum, dish) =>
      dish.cartOrder && accountDishes.some((d) => d.id === dish.id)
        ? sum + ((dish.price || 0) + (dish.extra_price || 0)) * dish.quantity
        : sum,
    0,
  );
  const totalDelPOS = Math.max(tableTotalPrice - totalPedidosEnFolio, 0);

  const getPaymentAmount = () => {
    switch (paymentType) {
      case "full-bill":
        return unpaidAmount;
      case "equal-shares":
        return equalShare(totalDelPOS, equalPeopleCount, unpaidAmount);
      case "choose-amount":
        return customPaymentAmount ? parseFloat(customPaymentAmount) : 0;
      case "select-items":
        return unpaidDishes.reduce(
          (sum, dish) =>
            sum +
            ((dish.price || 0) + (dish.extra_price || 0)) *
              (selectedPieces[dish.id]?.length || 0),
          0,
        );
      default:
        return amount ? parseFloat(amount) : 0;
    }
  };

  const baseAmount = getPaymentAmount();
  const maxAllowedAmount = unpaidAmount;
  // Tras pagos por monto o a partes iguales, un platillo puede costar más de lo que falta
  const exceedsRemaining =
    paymentType === "select-items" && baseAmount - unpaidAmount > 0.005;

  const tipAmount = useMemo(() => {
    if (customTip && parseFloat(customTip) > 0) {
      return parseFloat(customTip);
    }
    // In cents: SR and the receipt get the same tip that is charged
    return Math.round(baseAmount * tipPercentage) / 100;
  }, [customTip, baseAmount, tipPercentage]);

  const commissions = useMemo(() => {
    return calculateCommissions(baseAmount, tipAmount);
  }, [baseAmount, tipAmount]);

  const { evenClientCharge, totalAmountCharged: paymentAmount } = commissions;

  const MINIMUM_AMOUNT = 20;
  const isUnderMinimum = paymentAmount < MINIMUM_AMOUNT;

  const handleTipPercentage = (percentage: number) => {
    setTipPercentage(percentage);
    setCustomTip("");
  };

  const handleCustomTipChange = (value: string) => {
    setCustomTip(value);
    setTipPercentage(0);
  };

  // Elegir monto: solo números con 2 decimales; si pasa de lo restante se topa
  const handleAmountChange = (value: string) => {
    let limpio = value.replace(/[^0-9.]/g, "");
    const punto = limpio.indexOf(".");
    if (punto >= 0) {
      limpio =
        limpio.slice(0, punto + 1) +
        limpio
          .slice(punto + 1)
          .replace(/\./g, "")
          .slice(0, 2);
    }
    if ((parseFloat(limpio) || 0) - maxAllowedAmount > 0.005) {
      setCustomPaymentAmount(maxAllowedAmount.toFixed(2));
      setAmountOverMax(true);
    } else {
      setCustomPaymentAmount(limpio);
      setAmountOverMax(false);
    }
  };

  const tipPickerProps = {
    tipPercentage,
    showCustomTip: showCustomTipInput,
    customTip,
    onTipPercentage: (p: number) => {
      handleTipPercentage(p);
      setShowCustomTipInput(false);
    },
    onCustomTipOpen: () => {
      setShowCustomTipInput(true);
      setTipPercentage(0);
    },
    onCustomTipClose: () => {
      setShowCustomTipInput(false);
      handleTipPercentage(15);
    },
    onCustomTipChange: handleCustomTipChange,
  };

  const handleContinueToCardSelection = () => {
    const queryParams = new URLSearchParams({
      type: paymentType,
      amount: paymentAmount.toString(),
      baseAmount: baseAmount.toString(),
      tipAmount: tipAmount.toString(),
      ...(paymentType === "select-items" && {
        selectedItems: encodeSelection(
          Object.fromEntries(
            Object.entries(selectedPieces).map(([id, p]) => [id, p.length]),
          ),
          (id) => unpaidDishes.find((d) => d.id === id)?.quantity ?? 1,
        ),
      }),
    });

    navigateWithTable(`/card-selection?${queryParams.toString()}`);
  };

  if (!tableNumber) {
    return (
      <div className="min-h-dvh bg-tone-50 flex items-center justify-center">
        <div className="text-center px-4 md:px-6 lg:px-8">
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-medium text-tone-800 mb-4 md:mb-6">
            {tc("invalidTableTitle")}
          </h1>
          <p className="text-tone-600 text-base md:text-lg lg:text-xl">
            {tc("invalidTableMessage")}
          </p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-even-evergreen flex flex-col">
        <MenuHeader />

        <div className="w-full flex-1 flex flex-col justify-end">
          <div className="fixed bottom-0 left-0 right-0 z-50 flex justify-center">
            <div className="flex flex-col relative px-4 md:px-6 lg:px-8 w-full">
              <div className="left-4 right-4 bg-even-evergreen rounded-t-4xl translate-y-7 z-0">
                <div className="py-6 md:py-8 lg:py-10 px-8 md:px-10 lg:px-12 flex flex-col justify-center">
                  <h1 className="text-mist text-xl md:text-2xl lg:text-3xl font-medium">
                    {tc("tableLabel", { table: tableNumber ?? "" })}
                  </h1>
                  <h1 className="font-medium text-white text-3xl md:text-4xl lg:text-5xl leading-7 md:leading-9 lg:leading-tight mt-2 md:mt-3 mb-6 md:mb-8">
                    {t("subtitle")}
                  </h1>
                </div>
              </div>

              <div className="bg-white rounded-t-4xl relative z-10 flex flex-col pt-5 md:pt-6 lg:pt-8 pb-4 md:pb-5">
                <div className="space-y-3 md:space-y-4 lg:space-y-5 px-8 md:px-10 lg:px-12 animate-pulse">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <div className="h-4 bg-tone-200 rounded w-28"></div>
                      <div className="h-4 bg-tone-200 rounded w-20"></div>
                    </div>
                  </div>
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
      className={`bg-even-evergreen flex flex-col ${
        paymentType === "select-items" ? "h-dvh overflow-hidden" : "min-h-dvh"
      }`}
    >
      <MenuHeader />

      {paymentType === "equal-shares" ? (
        <EqualSplitView
          tableNumber={tableNumber}
          remaining={totalDelPOS}
          share={baseAmount}
          people={equalPeopleCount}
          onPeopleChange={(n) => setEqualPeople(String(n))}
          tipPercentage={tipPercentage}
          customTip={customTip}
          onTipPercentage={(p) => {
            handleTipPercentage(p);
            setShowCustomTipInput(false);
          }}
          onCustomTipChange={handleCustomTipChange}
          tipAmount={tipAmount}
          total={paymentAmount}
          isUnderMinimum={isUnderMinimum}
          disabled={baseAmount <= 0 || isUnderMinimum}
          onContinue={handleContinueToCardSelection}
        />
      ) : paymentType === "full-bill" ? (
        <FullBillTipView
          {...tipPickerProps}
          tableNumber={tableNumber}
          tableTotal={tableTotalPrice}
          paidAmount={paidAmount}
          remaining={unpaidAmount}
          tipAmount={tipAmount}
          total={paymentAmount}
          isUnderMinimum={isUnderMinimum}
          onContinue={handleContinueToCardSelection}
        />
      ) : paymentType === "choose-amount" ? (
        <ChooseAmountTipView
          {...tipPickerProps}
          tableNumber={tableNumber}
          tableTotal={tableTotalPrice}
          paidAmount={paidAmount}
          remaining={unpaidAmount}
          amount={customPaymentAmount}
          onAmountChange={handleAmountChange}
          amountOverMax={amountOverMax}
          baseAmount={baseAmount}
          tipAmount={tipAmount}
          total={paymentAmount}
          isUnderMinimum={isUnderMinimum}
          onShowBreakdown={() => setShowTotalModal(true)}
          onContinue={handleContinueToCardSelection}
        />
      ) : paymentType === "select-items" ? (
        <SelectItemsView
          {...tipPickerProps}
          tableNumber={tableNumber}
          dishes={listedDishes}
          selection={selectedPieces}
          onSelectionChange={setSelectedPieces}
          showImages={showImages}
          remaining={unpaidAmount}
          baseAmount={baseAmount}
          tipAmount={tipAmount}
          total={paymentAmount}
          isUnderMinimum={isUnderMinimum}
          exceedsRemaining={exceedsRemaining}
          heldAmount={montoApartado}
          onShowBreakdown={() => setShowTotalModal(true)}
          onContinue={handleContinueToCardSelection}
        />
      ) : null}

      {/* Modal de resumen del total */}
      {showTotalModal && (
        <div
          className="fixed inset-0 flex items-end justify-center backdrop-blur-sm"
          style={{ zIndex: 99999 }}
        >
          <div
            className="absolute inset-0 bg-black/20"
            onClick={() => setShowTotalModal(false)}
          ></div>

          <div className="relative bg-white rounded-t-4xl w-full mx-4 md:mx-6 lg:mx-8">
            <div className="px-6 pt-4 md:px-8 lg:px-10 md:pt-6 lg:pt-8">
              <div className="flex items-center justify-between pb-4 border-b bg-surfaceborder-stroke">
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

            <div className="px-6 py-4 md:px-8 lg:px-10 md:py-6 lg:py-8">
              <p className="text-black mb-4 text-base md:text-lg lg:text-xl">
                {t("totalBreakdownIntro")}
              </p>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-black font-medium text-base md:text-lg lg:text-xl">
                    +{" "}
                    {paymentType === "full-bill"
                      ? t("consumptionLabel")
                      : paymentType === "select-items"
                        ? t("yourItemsLabel")
                        : paymentType === "equal-shares"
                          ? t("yourShareBreakdown")
                          : paymentType === "choose-amount"
                            ? t("yourAmountBreakdown")
                            : t("yourShareBreakdown")}
                  </span>
                  <span className="text-black font-medium text-base md:text-lg lg:text-xl">
                    ${baseAmount.toFixed(2)} MXN
                  </span>
                </div>
                {tipAmount > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-black font-medium text-base md:text-lg lg:text-xl">
                      {t("tipBreakdown")}
                    </span>
                    <span className="text-black font-medium text-base md:text-lg lg:text-xl">
                      ${tipAmount.toFixed(2)} MXN
                    </span>
                  </div>
                )}
                {evenClientCharge > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-black font-medium text-base md:text-lg lg:text-xl">
                      {t("serviceCommissionBreakdown")}
                    </span>
                    <span className="text-black font-medium text-base md:text-lg lg:text-xl">
                      ${evenClientCharge.toFixed(2)} MXN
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
