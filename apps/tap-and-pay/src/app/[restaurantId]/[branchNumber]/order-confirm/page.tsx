"use client";

import { DEFAULT_TIP_PERCENTAGE } from "@even/payments";
import { AsteriskSpinner } from "@even/ui";
import { TipPicker } from "@even/ui/diner";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import MenuHeaderBack from "@/app/components/headers/MenuHeaderBack";
import { useOrderingAccess } from "@/app/hooks/useOrderingAccess";
import { useTableNavigation } from "@/app/hooks/useTableNavigation";
import { useCart } from "@/app/context/CartContext";
import { calculateCommissions } from "@/app/utils/commissionCalculator";

const MINIMUM_AMOUNT = 20;

// Portado de order-confirm de Tap Order & Pay: subtotal, propina y total.
export default function OrderConfirmPage() {
  const t = useTranslations("Ordering");
  const tc = useTranslations("Common");
  const { ready } = useOrderingAccess();
  const { items, totalAmount: baseAmount, hasLoaded, isLoading } = useCart();
  const { navigateWithTable, prefetchWithTable } = useTableNavigation();
  // El siguiente paso se precarga para que abra al instante
  useEffect(() => {
    prefetchWithTable("/order-card-selection");
  }, [prefetchWithTable]);

  const [tipPercentage, setTipPercentage] = useState(DEFAULT_TIP_PERCENTAGE);
  const [customTip, setCustomTip] = useState("");
  const [isNavigating, setIsNavigating] = useState(false);

  const tipAmount = useMemo(() => {
    if (customTip && parseFloat(customTip) > 0) return parseFloat(customTip);
    return Math.round(((baseAmount * tipPercentage) / 100) * 100) / 100;
  }, [customTip, baseAmount, tipPercentage]);

  const { totalAmountCharged: totalAmount } = useMemo(
    () => calculateCommissions(baseAmount, tipAmount),
    [baseAmount, tipAmount],
  );
  const isUnderMinimum = totalAmount < MINIMUM_AMOUNT;

  // Carrito vacío (link viejo, navegación stale): de vuelta al menú
  useEffect(() => {
    if (ready && hasLoaded && !isLoading && items.length === 0) navigateWithTable("/menu", true);
  }, [ready, hasLoaded, isLoading, items.length, navigateWithTable]);

  if (!ready || !hasLoaded) {
    return (
      <div className="min-h-dvh bg-even-evergreen flex flex-col">
        <div className="fixed top-0 left-0 right-0 z-50">
          <MenuHeaderBack />
        </div>
        <div className="fixed bottom-0 left-0 right-0 z-40 flex justify-center">
          <div className="flex flex-col relative px-4 md:px-6 lg:px-8 w-full">
            <div className="bg-even-evergreen rounded-t-4xl translate-y-7 z-0">
              <div className="py-6 px-8">
                <div className="h-8 w-2/3 bg-white/20 rounded-full mt-2 mb-6 animate-pulse" />
              </div>
            </div>
            <div className="bg-white rounded-t-4xl relative z-10 flex flex-col px-8 py-8 gap-4">
              <div className="h-4 w-full bg-tone-200 rounded-full animate-pulse" />
              <div className="h-8 w-full bg-tone-100 rounded-full animate-pulse" />
              <div className="h-12 w-full bg-tone-200 rounded-full animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-even-evergreen flex flex-col">
      <div className="fixed top-0 left-0 right-0 z-50">
        <MenuHeaderBack />
      </div>
      <div className="h-20" />

      <div className="fixed bottom-0 left-0 right-0 z-40 flex justify-center">
        <div className="flex flex-col relative px-4 md:px-6 lg:px-8 w-full">
          <div className="bg-even-evergreen rounded-t-4xl translate-y-7 z-0">
            <div className="py-6 px-8 flex flex-col justify-center">
              <h1 className="font-medium text-white text-3xl leading-7 mt-2 mb-6">{t("orderConfirmTitle")}</h1>
            </div>
          </div>

          <div className="bg-white rounded-t-4xl relative z-10 flex flex-col px-8 py-8 overflow-y-auto max-h-[calc(100dvh-8rem)]">
            <div className="space-y-2 mb-4">
              <div className="flex justify-between items-center">
                <span className="text-black font-medium text-base md:text-lg lg:text-xl">{tc("subtotal")}</span>
                <span className="text-black font-medium text-base md:text-lg lg:text-xl">${baseAmount.toFixed(2)} MXN</span>
              </div>
            </div>

            <div className="mb-4">
              <TipPicker
                tipPercentage={tipPercentage}
                customTip={customTip}
                onTipPercentage={(percentage) => {
                  setTipPercentage(percentage);
                  setCustomTip("");
                }}
                onCustomTipChange={(value) => {
                  setCustomTip(value);
                  setTipPercentage(0);
                }}
                labelClassName="text-black font-medium text-base md:text-lg lg:text-xl whitespace-nowrap"
              />
            </div>

            {isUnderMinimum && items.length > 0 && (
              <div className="bg-danger-50 px-6 py-3 -mx-8 rounded-lg mb-4">
                <div className="flex justify-center items-center gap-3">
                  <X className="size-6 text-danger-500 shrink-0" />
                  <p className="text-danger-700 font-medium text-base md:text-lg">
                    {t("minimumWarning", { amount: MINIMUM_AMOUNT.toFixed(2) })}
                  </p>
                </div>
              </div>
            )}

            <div className="flex justify-between items-center border-t pt-4 mb-6">
              <span className="text-black font-medium text-base md:text-lg lg:text-xl">{t("totalToPay")}</span>
              <span className="font-medium text-black text-base md:text-lg lg:text-xl">${totalAmount.toFixed(2)} MXN</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsNavigating(true);
                navigateWithTable(`/order-card-selection?tipAmount=${tipAmount.toFixed(2)}`);
              }}
              disabled={isUnderMinimum || isNavigating}
              className={`w-full flex items-center justify-center gap-2 text-even-evergreen py-3 rounded-full cursor-pointer transition-all active:scale-90 bg-even-grass ${
                isUnderMinimum || isNavigating ? "opacity-50 cursor-not-allowed" : "animate-pulse-button"
              }`}
            >
              {isNavigating && <AsteriskSpinner />}
              {t("continueCta")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
