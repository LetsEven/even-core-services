"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CircleAlert, Loader2, Plus, Trash2, X } from "lucide-react";
import MenuHeaderBack from "@/app/components/headers/MenuHeaderBack";
import OrderAnimation from "@/app/components/UI/OrderAnimation";
import { useOrderingAccess } from "@/app/hooks/useOrderingAccess";
import { useTableNavigation } from "@/app/hooks/useTableNavigation";
import { useCart } from "@/app/context/CartContext";
import { usePayment } from "@/app/context/PaymentContext";
import { useAuth } from "@/app/context/AuthContext";
import { useGuest } from "@/app/context/GuestContext";
import { paymentService } from "@/app/services/payment.service";
import { cartOrderService } from "@/app/services/cartOrder.service";
import { calculateCommissions } from "@/app/utils/commissionCalculator";
import { getCardTypeIcon } from "@/app/utils/cardIcons";
import { storedGuestName } from "@/app/utils/authReturn";
import {
  ensurePaymentIntent,
  clearStoredPaymentIntent,
  updateStoredPaymentIntent,
} from "@/app/utils/paymentIdempotency";
import type { DishOrder } from "@/app/types/order";

const MINIMUM_AMOUNT = 20;
const POLL_INTERVAL_MS = 1500;
const POLL_TIMEOUT_MS = 30000;
const ERRORES_DE_CUENTA = ["account_closed", "ordering_disabled", "account_not_found", "account_branch_mismatch"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const defaultSystemCard = {
  id: "system-default-card",
  lastFourDigits: "1234",
  cardBrand: "amex",
  cardType: "credit",
  isDefault: true,
  isSystemCard: true,
};

function codigoDe(res: { code?: string; error?: unknown }) {
  return res.code ?? (typeof res.error === "object" ? (res.error as { code?: string })?.code : undefined);
}

// Portado de card-selection de Tap Order & Pay (por ahora solo tarjeta guardada).
export default function OrderCardSelectionPage() {
  const t = useTranslations("Ordering");
  const tc = useTranslations("Common");
  const params = useParams();
  const searchParams = useSearchParams();
  const { ready, account, tableNumber } = useOrderingAccess();
  const { navigateWithTable } = useTableNavigation();
  const { items, totalAmount: baseAmount, orderNotes, clear, hasLoaded, isLoading } = useCart();
  const { paymentMethods, deletePaymentMethod } = usePayment();
  const { user, profile } = useAuth();
  const { guestId, guestName } = useGuest();

  const tipAmount = Math.max(0, parseFloat(searchParams.get("tipAmount") || "0") || 0);
  const commissions = useMemo(() => calculateCommissions(baseAmount, tipAmount), [baseAmount, tipAmount]);
  const totalAmount = commissions.totalAmountCharged;
  const isUnderMinimum = totalAmount < MINIMUM_AMOUNT;

  const allPaymentMethods = useMemo(
    () =>
      process.env.NEXT_PUBLIC_SHOW_TEST_CARD === "true" ? [defaultSystemCard, ...paymentMethods] : paymentMethods,
    [paymentMethods],
  );
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<string | null>(null);
  const [deletingCardId, setDeletingCardId] = useState<string | null>(null);
  const [showTotalModal, setShowTotalModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showAnimation, setShowAnimation] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [completedOrderId, setCompletedOrderId] = useState<string | null>(null);
  const [completedItems, setCompletedItems] = useState<DishOrder[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const customerName =
    (profile ? [profile.firstName, profile.lastName].filter(Boolean).join(" ") : "") ||
    guestName ||
    storedGuestName() ||
    t("guestFallbackName");

  useEffect(() => {
    if (!selectedPaymentMethodId && allPaymentMethods.length > 0) {
      setSelectedPaymentMethodId((allPaymentMethods.find((pm) => pm.isDefault) || allPaymentMethods[0]).id);
    }
  }, [allPaymentMethods, selectedPaymentMethodId]);

  // Carrito vacío sin un pedido en curso: de vuelta al menú
  useEffect(() => {
    if (ready && hasLoaded && !isLoading && items.length === 0 && !showAnimation && !verifying && !completedOrderId) {
      navigateWithTable("/menu", true);
    }
  }, [ready, hasLoaded, isLoading, items.length, showAnimation, verifying, completedOrderId, navigateWithTable]);

  useEffect(() => {
    if (!verifying || !completedOrderId) return;
    setVerifying(false);
    navigateWithTable("/order?pedido=ok", true);
  }, [verifying, completedOrderId, navigateWithTable]);

  const handleInitiatePayment = () => {
    if (!selectedPaymentMethodId) {
      setErrorMessage(t("selectCardCta"));
      return;
    }
    setErrorMessage(null);
    setCompletedItems(
      items.map((i) => ({
        id: i.cartItemId,
        item: i.name,
        quantity: i.quantity,
        price: i.price,
        extra_price: i.extraPrice,
        total_price: (i.price + i.extraPrice) * i.quantity,
        status: "preparing",
        payment_status: "paid",
        images: i.images,
      })) as DishOrder[],
    );
    setShowAnimation(true);
  };

  const esperarCobro = async (intentKey: string) => {
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const s = await paymentService.getPaymentIntentStatus(intentKey);
      if (s.success) {
        if (s.status === "unknown") return null;
        if ((s.status === "charged" || s.status === "confirmed") && s.ecartpay_order_id) return s.ecartpay_order_id;
      }
      await sleep(POLL_INTERVAL_MS);
    }
    return null;
  };

  // Ya se cobró: el confirm es idempotente y se reintenta ante fallas transitorias
  const confirmar = async (ecartpayOrderId: string): Promise<string | null> => {
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    let primero = true;
    while (primero || Date.now() < deadline) {
      primero = false;
      const res = await cartOrderService.confirm({
        // Mesa sin cuenta: va la mesa y el pedido abre el folio
        tap_pay_order_id: account?.order_id ?? null,
        table_number: account?.order_id ? null : tableNumber,
        restaurant_id: Number(params.restaurantId),
        branch_number: Number(params.branchNumber),
        customer_name: customerName,
        customer_email: profile?.email || user?.email || null,
        customer_phone: user?.phone || null,
        guest_id: guestId,
        user_id: user?.id || null,
        is_guest: !user?.id,
        order_notes: orderNotes.trim() || null,
        items: items.map((i) => ({
          item: i.name,
          quantity: i.quantity,
          price: i.price,
          images: i.images,
          custom_fields: i.customFields.length > 0 ? i.customFields : null,
          extra_price: i.extraPrice,
          menu_item_id: i.menuItemId,
          special_instructions: i.specialInstructions || null,
          user_discount_id: i.userDiscountId || null,
          is_promo_item: !!i.isPromoItem,
          cart_item_id: i.cartItemId,
        })),
        base_amount: baseAmount,
        tip_amount: tipAmount,
        total_amount_charged: totalAmount,
        ecartpay_order_id: ecartpayOrderId,
        payment_method_id: selectedPaymentMethodId === "system-default-card" ? null : selectedPaymentMethodId,
        payment_source: "saved_card",
        currency: "MXN",
      });
      if (res.success && res.data?.order?.id) return res.data.order.id;
      const code = codigoDe(res);
      if (!(code === "confirm_in_progress" || code === "confirm_conflict" || !code)) return null;
      await sleep(POLL_INTERVAL_MS);
    }
    return null;
  };

  const fallar = (mensaje: string) => {
    setShowAnimation(false);
    setVerifying(false);
    setErrorMessage(mensaje);
  };

  const handleConfirmPayment = async () => {
    if (!(account?.order_id || tableNumber) || !selectedPaymentMethodId || items.length === 0) return;
    setIsProcessing(true);
    let completado = false;
    try {
      const intent = await ensurePaymentIntent({
        items: items.map((i) => ({
          menuItemId: i.menuItemId,
          quantity: i.quantity,
          extraPrice: i.extraPrice,
          customFields: i.customFields,
        })),
        tipAmount,
        total: totalAmount,
      });

      let ecartpayOrderId = intent.ecartpayOrderId;
      if (!ecartpayOrderId) {
        const res = await paymentService.processPayment({
          paymentMethodId: selectedPaymentMethodId,
          amount: totalAmount,
          currency: "MXN",
          description: `Pedido Mesa ${tableNumber} - ${customerName}`,
          orderId: `cart-${Date.now()}`,
          tableNumber: tableNumber ?? undefined,
          restaurantId: String(params.restaurantId),
          baseAmount,
          tipAmount,
          service: "tap-and-pay",
          items: items.map((i) => ({
            name: i.name,
            price: i.price,
            quantity: i.quantity,
            extraPrice: i.extraPrice * i.quantity,
            cartItemId: i.cartItemId,
          })),
          ...(account?.order_id
            ? { id_tap_pay_cart_account: account.order_id }
            : {
                tap_pay_cart_table: {
                  branch_number: Number(params.branchNumber),
                  table_number: String(tableNumber),
                },
              }),
          intentKey: intent.intentKey,
          fingerprint: intent.fingerprint,
          payerName: customerName,
        });

        if (!res.success) {
          const code = codigoDe(res);
          if (code && ERRORES_DE_CUENTA.includes(code)) {
            clearStoredPaymentIntent();
            return fallar(t("accountClosedError"));
          }
          if (code === "payment_in_progress") {
            ecartpayOrderId = await esperarCobro(intent.intentKey);
            if (!ecartpayOrderId) return fallar(t("paymentUnknownError"));
          } else if (code === "payment_unknown" || code === "charge_unconfirmed") {
            return fallar(t("paymentUnknownError"));
          } else {
            clearStoredPaymentIntent();
            const msg = typeof res.error === "object" ? (res.error as { message?: string })?.message : undefined;
            return fallar(msg || t("paymentFailedError"));
          }
        } else {
          ecartpayOrderId = res.payment?.id ?? null;
        }
        if (ecartpayOrderId) updateStoredPaymentIntent({ ecartpayOrderId });
      }

      if (!ecartpayOrderId) return fallar(t("paymentUnknownError"));

      const orderId = await confirmar(ecartpayOrderId);
      if (!orderId) return fallar(t("confirmFailedError"));

      completado = true;
      clearStoredPaymentIntent();
      await clear();
      setCompletedOrderId(orderId);
    } finally {
      if (!completado) setIsProcessing(false);
    }
  };

  const handleDeleteCard = async (paymentMethodId: string) => {
    if (!confirm(t("confirmDeleteCard"))) return;
    setDeletingCardId(paymentMethodId);
    try {
      await deletePaymentMethod(paymentMethodId);
    } finally {
      setDeletingCardId(null);
    }
  };

  if (!ready || !hasLoaded) {
    return (
      <div className="min-h-dvh bg-even-evergreen flex flex-col">
        <MenuHeaderBack />
        <div className="px-4 md:px-6 w-full flex-1 flex flex-col">
          <div className="bg-even-evergreen rounded-t-4xl translate-y-7 z-0">
            <div className="py-6 px-8">
              <div className="h-8 w-3/4 bg-white/20 rounded-full mt-2 mb-6 animate-pulse" />
            </div>
          </div>
          <div className="bg-white rounded-t-4xl flex-1 px-8 py-8 flex flex-col gap-4 z-10">
            <div className="h-4 w-full bg-tone-200 rounded-full animate-pulse" />
            <div className="h-12 w-full bg-tone-100 rounded-full animate-pulse" />
            <div className="h-12 w-full bg-tone-100 rounded-full animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {showAnimation && (
        <OrderAnimation
          userName={customerName}
          orderedItems={completedItems}
          orderId={completedOrderId}
          onTimeout={() => {
            setShowAnimation(false);
            setVerifying(true);
          }}
          onContinue={() => navigateWithTable("/order?pedido=ok", true)}
          onCancel={() => setShowAnimation(false)}
          onConfirm={handleConfirmPayment}
        />
      )}

      {verifying && (
        <div className="fixed inset-0 z-9999 bg-white flex flex-col items-center justify-center px-8 text-center gap-6">
          <Loader2 className="size-12 text-even-evergreen animate-spin" />
          <div>
            <h2 className="text-xl font-medium text-black mb-2">{t("verifyingPaymentTitle")}</h2>
            <p className="text-sm text-tone-500 max-w-xs">{t("verifyingPaymentMessage")}</p>
          </div>
        </div>
      )}

      <div className="min-h-dvh bg-even-evergreen flex flex-col">
        <MenuHeaderBack />

        <div className="px-4 md:px-6 lg:px-8 w-full flex-1 flex flex-col">
          <div className="bg-even-evergreen rounded-t-4xl translate-y-7 z-0">
            <div className="py-6 px-8 flex flex-col justify-center">
              <h1 className="font-medium text-white text-3xl leading-7 mt-2 mb-6">{t("selectPaymentMethodTitle")}</h1>
            </div>
          </div>

          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="bg-white rounded-t-4xl flex-1 flex flex-col px-8 overflow-hidden z-50">
              <div className="flex-1 overflow-y-auto py-8 pb-30">
                <div className="space-y-2 mb-6">
                  <div className="flex justify-between items-center">
                    <span className="text-black font-medium text-base md:text-lg lg:text-xl">{tc("subtotal")}</span>
                    <span className="text-black font-medium text-base md:text-lg lg:text-xl">${baseAmount.toFixed(2)} MXN</span>
                  </div>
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

                <div className="space-y-2 mb-4">
                  <div className="flex justify-between items-center border-t pt-2">
                    <div className="flex items-center gap-2">
                      <span className="text-black font-medium text-base md:text-lg lg:text-xl">{t("totalToPay")}</span>
                      <CircleAlert
                        className="size-4 cursor-pointer text-tone-500"
                        strokeWidth={2.3}
                        onClick={() => setShowTotalModal(true)}
                      />
                    </div>
                    <span className="font-medium text-black text-base md:text-lg lg:text-xl">${totalAmount.toFixed(2)} MXN</span>
                  </div>
                </div>

                {errorMessage && (
                  <div className="bg-danger-50 text-danger-700 rounded-lg px-4 py-3 mb-4 text-sm md:text-base">{errorMessage}</div>
                )}

                <div className="mb-2.5">
                  <h3 className="text-black font-medium mb-3">{t("paymentMethods")}</h3>
                  <div className="space-y-2.5">
                    {allPaymentMethods.map((method) => (
                      <div
                        key={method.id}
                        className={`flex items-center py-1.5 px-5 pl-10 border rounded-full transition-colors ${
                          selectedPaymentMethodId === method.id
                            ? "border-even-grass bg-even-grass/10"
                            : "border-black/50 bg-surface"
                        }`}
                      >
                        <div
                          onClick={() => setSelectedPaymentMethodId(method.id)}
                          className="flex items-center justify-center gap-3 mx-auto cursor-pointer"
                        >
                          <div>{getCardTypeIcon(method.cardBrand)}</div>
                          <p className="text-black">**** {method.lastFourDigits}</p>
                        </div>
                        <div
                          onClick={() => setSelectedPaymentMethodId(method.id)}
                          className={`w-4 h-4 rounded-full border-2 cursor-pointer ${
                            selectedPaymentMethodId === method.id ? "border-even-grass bg-even-grass" : "border-tone-300"
                          }`}
                        >
                          {selectedPaymentMethodId === method.id && (
                            <div className="w-full h-full rounded-full bg-white scale-50" />
                          )}
                        </div>
                        {!("isSystemCard" in method && method.isSystemCard) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCard(method.id)}
                            disabled={deletingCardId === method.id}
                            className="pl-2 text-tone-400 hover:text-danger-600 transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            {deletingCardId === method.id ? (
                              <Loader2 className="size-5 animate-spin" />
                            ) : (
                              <Trash2 className="size-5" />
                            )}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mb-2.5">
                  <button
                    type="button"
                    onClick={() => navigateWithTable("/add-card?scan=false")}
                    className="border border-black/50 flex justify-center items-center gap-1 w-full text-black py-3 rounded-full cursor-pointer transition-colors bg-surface hover:bg-tone-100"
                  >
                    <Plus className="size-5" />
                    {t("addPaymentMethod")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="fixed bottom-0 left-0 right-0 bg-white mx-4 px-8 z-90 py-6 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
          <button
            type="button"
            onClick={handleInitiatePayment}
            disabled={isProcessing || !selectedPaymentMethodId || isUnderMinimum}
            className={`py-3 text-even-evergreen rounded-full cursor-pointer font-normal h-fit w-full flex items-center justify-center text-base active:scale-95 transition-transform bg-even-grass px-10 ${
              isProcessing || !selectedPaymentMethodId || isUnderMinimum
                ? "opacity-50 cursor-not-allowed"
                : "animate-pulse-button"
            }`}
          >
            {isProcessing ? (
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>{t("processingPaymentCta")}</span>
              </div>
            ) : !selectedPaymentMethodId ? (
              t("selectCardCta")
            ) : isUnderMinimum ? (
              t("minimumNotReachedCta")
            ) : (
              t("payAndOrderCta")
            )}
          </button>
        </div>

        {showTotalModal && (
          <div className="fixed inset-0 flex items-end justify-center backdrop-blur-sm" style={{ zIndex: 99999 }}>
            <div className="absolute inset-0 bg-black/20" onClick={() => setShowTotalModal(false)} />
            <div className="relative bg-white rounded-t-4xl w-full mx-4 md:mx-6 lg:mx-8">
              <div className="px-6 md:px-8 pt-4">
                <div className="flex items-center justify-between pb-4 border-b border-stroke">
                  <h3 className="text-lg md:text-xl font-semibold text-black">{t("totalSummaryTitle")}</h3>
                  <button
                    type="button"
                    onClick={() => setShowTotalModal(false)}
                    className="p-1 hover:bg-tone-100 rounded-full transition-colors cursor-pointer"
                  >
                    <X className="size-5 text-tone-500" />
                  </button>
                </div>
              </div>
              <div className="px-6 md:px-8 py-4 md:py-5 space-y-3 md:space-y-4">
                <p className="text-black text-base md:text-lg">{t("totalSummaryIntro")}</p>
                <div className="flex justify-between items-center">
                  <span className="text-black font-medium text-base md:text-lg">{t("subtotalBreakdownLabel")}</span>
                  <span className="text-black font-medium text-base md:text-lg">${baseAmount.toFixed(2)} MXN</span>
                </div>
                {tipAmount > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-black font-medium text-base md:text-lg">{t("tipLabelPrefix")}</span>
                    <span className="text-black font-medium text-base md:text-lg">${tipAmount.toFixed(2)} MXN</span>
                  </div>
                )}
                {commissions.evenClientCharge > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-black font-medium text-base md:text-lg">{t("serviceCommissionLabel")}</span>
                    <span className="text-black font-medium text-base md:text-lg">
                      ${commissions.evenClientCharge.toFixed(2)} MXN
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
