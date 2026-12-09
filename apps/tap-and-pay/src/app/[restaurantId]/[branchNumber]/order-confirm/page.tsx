"use client";

import { AsteriskSpinner } from "@even/ui";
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

  const [tipPercentage, setTipPercentage] = useState(10);
  const [customTip, setCustomTip] = useState("");
  const [showCustomTipInput, setShowCustomTipInput] = useState(false);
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
              <div className="flex items-center gap-4 mb-3">
                <span className="text-black font-medium text-base md:text-lg lg:text-xl whitespace-nowrap">{t("tip")}</span>
                <div className="grid grid-cols-5 gap-2 flex-1">
                  {[0, 10, 15, 20].map((percentage) => (
                    <button
                      key={percentage}
                      type="button"
                      onClick={() => {
                        setTipPercentage(percentage);
                        setCustomTip("");
                        setShowCustomTipInput(false);
                      }}
                      className={`py-1 md:py-1.5 rounded-full border border-stroke/40 text-black transition-colors cursor-pointer ${
                        tipPercentage === percentage && !showCustomTipInput
                          ? "bg-even-grass text-even-evergreen"
                          : "bg-surface hover:border-tone-400"
                      }`}
                    >
                      {percentage}%
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setShowCustomTipInput(true);
                      setTipPercentage(0);
                    }}
                    className={`py-1 md:py-1.5 rounded-full border border-stroke/40 text-black transition-colors cursor-pointer ${
                      showCustomTipInput ? "bg-even-grass text-even-evergreen" : "bg-surface hover:border-tone-400"
                    }`}
                  >
                    $
                  </button>
                </div>
              </div>

              {showCustomTipInput && (
                <div className="relative w-full mb-3">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-black text-sm">$</span>
                  <input
                    type="number"
                    value={customTip}
                    onChange={(e) => {
                      setCustomTip(e.target.value);
                      setTipPercentage(0);
                    }}
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    autoFocus
                    className="w-full pl-8 pr-4 py-1 md:py-1.5 border border-stroke/40 rounded-full focus:outline-none focus:ring focus:ring-tone-400 text-black text-center bg-surface [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [-moz-appearance:textfield]"
                  />
                </div>
              )}

              {tipAmount > 0 && (
                <div className="flex justify-end items-center mt-2 text-sm">
                  <span className="text-even-grass font-medium">+${tipAmount.toFixed(2)} MXN</span>
                </div>
              )}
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
