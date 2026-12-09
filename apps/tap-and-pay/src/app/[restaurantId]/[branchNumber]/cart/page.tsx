"use client";

import { AsteriskSpinner } from "@even/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, Minus, Plus, ShoppingBag } from "lucide-react";
import MenuHeaderBack from "@/app/components/headers/MenuHeaderBack";
import { CartSkeleton } from "@/app/components/UI/Skeletons";
import { ItemCustomizations } from "@even/ui/diner";
import { useOrderingAccess } from "@/app/hooks/useOrderingAccess";
import { useTableNavigation } from "@/app/hooks/useTableNavigation";
import { useCart } from "@/app/context/CartContext";
import { useAuth } from "@/app/context/AuthContext";
import { useGuest } from "@/app/context/GuestContext";
import { storedGuestName } from "@/app/utils/authReturn";

const MINIMO_CARRITO = 20;

// Portado de CartView de Tap Order & Pay. Sin chequeo de POS (el pedido no va
// al POS) ni login obligatorio (Tap & Pay permite invitados).
export default function CartPage() {
  const t = useTranslations("Ordering");
  const tc = useTranslations("Common");
  const { ready, restaurant, tableNumber } = useOrderingAccess();
  const { navigateWithTable, prefetchWithTable } = useTableNavigation();
  // El siguiente paso se precarga para que abra al instante
  useEffect(() => {
    prefetchWithTable("/order-confirm");
  }, [prefetchWithTable]);
  const { isAuthenticated, profile } = useAuth();
  const { guestName } = useGuest();
  const { items, totalItems, setQuantity, orderNotes, setOrderNotes, updateOrderNotes, isLoading, hasLoaded } = useCart();
  const [notesOpen, setNotesOpen] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const showImages = restaurant?.menu_show_images !== false;

  const noPuedeSubir = (item: { isPromoItem?: boolean; userDiscountId?: string | null }) =>
    !!item.isPromoItem && !item.userDiscountId;
  const isPromoOnlyCart = items.length > 0 && items.every((i) => i.isPromoItem && !i.userDiscountId);

  const cartDisplayTotal = useMemo(
    () =>
      Math.round(
        items.reduce((sum, i) => sum + Math.round((i.price + i.extraPrice) * i.quantity * 100) / 100, 0) * 100,
      ) / 100,
    [items],
  );
  const bajoMinimo = items.length > 0 && cartDisplayTotal < MINIMO_CARRITO;

  if (!ready || !hasLoaded) return <CartSkeleton header={<MenuHeaderBack />} showImages={showImages} />;

  const deshabilitado = isLoading || isPromoOnlyCart || bajoMinimo;

  return (
    <div className="min-h-dvh bg-even-evergreen flex flex-col">
      <MenuHeaderBack />

      <div className="px-4 md:px-6 lg:px-8 w-full flex-1 flex flex-col">
        <div className="left-4 right-4 bg-even-evergreen rounded-t-4xl translate-y-7 z-0">
          <div className="py-6 md:py-8 lg:py-10 px-8 md:px-10 lg:px-12 flex flex-col justify-center">
            <h1 className="text-mist text-xl md:text-2xl lg:text-3xl font-medium">
              {tc("tableLabel", { table: tableNumber ?? "" })}
            </h1>
            <h2 className="font-medium text-white text-3xl md:text-4xl lg:text-5xl leading-7 md:leading-9 lg:leading-tight mt-2 md:mt-3 mb-6 md:mb-8">
              {items.length === 0 ? t("emptyCartHero") : t("confirmYourOrder")}
            </h2>
          </div>
        </div>

        <div className="flex-1 h-full flex flex-col overflow-hidden">
          <div className="bg-white rounded-t-4xl flex-1 z-5 flex flex-col px-6 md:px-8 lg:px-10 overflow-hidden">
            <div
              ref={scrollContainerRef}
              className="flex-1 overflow-y-auto flex flex-col pb-40 md:pb-[180px] lg:pb-[200px]"
            >
              <div className="pt-6 md:pt-8">
                <h2 className="bg-surface border border-stroke rounded-full px-3 md:px-4 lg:px-5 py-1 md:py-1.5 text-base md:text-lg lg:text-xl font-medium text-black w-fit mx-auto">
                  {t("myCart")}
                </h2>
              </div>

              {items.length === 0 ? (
                <div className="flex-1 flex items-center justify-center py-12 md:py-16 text-center">
                  <div className="flex flex-col items-center max-w-xs">
                    <div className="size-20 md:size-24 rounded-full bg-even-evergreen/5 flex items-center justify-center mb-5 md:mb-6">
                      <ShoppingBag className="size-9 md:size-10 text-even-evergreen/70" strokeWidth={1.5} />
                    </div>
                    <p className="text-black text-2xl md:text-3xl font-medium mb-2">{t("cartEmptyTitle")}</p>
                    <p className="text-tone-500 text-base md:text-lg mb-6 md:mb-8">{t("cartEmptySubtitle")}</p>
                    <button
                      type="button"
                      onClick={() => navigateWithTable("/menu")}
                      className="bg-even-grass text-even-evergreen font-medium text-base md:text-lg px-8 py-3 md:py-4 rounded-full transition-opacity hover:opacity-90 active:scale-95"
                    >
                      {t("backToMenu")}
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="text-black font-medium text-sm md:text-base lg:text-lg flex gap-10 md:gap-12 lg:gap-[68px] justify-end translate-y-4">
                    <span>{t("qtyLabel")}</span>
                    <span>{t("priceLabel")}</span>
                  </div>
                  <div className="divide-y divide-stroke/50">
                    {items.map((item, index) => (
                      <div key={`${item.menuItemId}-${item.cartItemId}-${index}`} className="py-3 md:py-4 lg:py-5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3 md:gap-4 lg:gap-5 flex-1 min-w-0">
                            {showImages && (
                              <div className="shrink-0">
                                <div className="size-16 md:size-20 lg:size-24 bg-tone-300 rounded-sm md:rounded-md flex items-center justify-center">
                                  {item.images[0] ? (
                                    <img src={item.images[0]} alt="" className="w-full h-full object-cover rounded-sm md:rounded-md" />
                                  ) : (
                                    <img src="/even/even-asterisk-evergreen.svg" alt="Even" className="size-10 md:size-12 lg:size-14 object-contain" />
                                  )}
                                </div>
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <h3 className="text-base md:text-lg lg:text-xl text-black capitalize">{item.name}</h3>
                              <ItemCustomizations customFields={item.customFields} note={item.specialInstructions} />
                            </div>
                          </div>
                          <div className="shrink-0 text-right flex items-center justify-center gap-4 md:gap-5 lg:gap-6">
                            <div className="flex items-center gap-2 md:gap-3">
                              <Minus
                                onClick={() => void setQuantity(item.cartItemId, item.quantity - 1)}
                                className="size-4 md:size-5 lg:size-6 text-black cursor-pointer"
                              />
                              <p className="text-base md:text-lg lg:text-xl text-black text-center">{item.quantity}</p>
                              <Plus
                                onClick={() => !noPuedeSubir(item) && void setQuantity(item.cartItemId, item.quantity + 1)}
                                className={`size-4 md:size-5 lg:size-6 text-black ${noPuedeSubir(item) ? "opacity-20 cursor-not-allowed" : "cursor-pointer"}`}
                              />
                            </div>
                            <div className="w-20 md:w-24 lg:w-28 text-right">
                              <p className="text-base md:text-lg lg:text-xl text-black whitespace-nowrap">
                                ${(item.price + item.extraPrice).toFixed(2)}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="text-black mt-6 md:mt-8">
                    <div
                      className="flex justify-between items-center gap-3 cursor-pointer"
                      onClick={() => setNotesOpen((prev) => !prev)}
                    >
                      <h3 className="font-medium text-black text-xl md:text-2xl lg:text-3xl">{t("notesTitle")}</h3>
                      <div className="size-7 md:size-8 lg:size-9 shrink-0 bg-surface rounded-full flex items-center justify-center border border-stroke/50">
                        <ChevronDown
                          className={`size-5 md:size-6 lg:size-7 text-black transition-transform duration-250 ${notesOpen ? "rotate-180" : ""}`}
                        />
                      </div>
                    </div>
                    {notesOpen && (
                      <div className="mt-3 md:mt-4 animate-in slide-in-from-top-2 duration-200">
                        <textarea
                          className="h-24 md:h-28 lg:h-32 text-base md:text-lg lg:text-xl w-full bg-surface border border-stroke-soft px-3 md:px-4 py-2 md:py-3 rounded-lg resize-none focus:outline-none"
                          placeholder={t("orderNotesPlaceholder")}
                          value={orderNotes}
                          onChange={(e) => setOrderNotes(e.target.value)}
                          maxLength={80}
                          onBlur={(e) => {
                            void updateOrderNotes(e.target.value);
                            setTimeout(() => {
                              window.scrollTo({ top: 0, behavior: "smooth" });
                              if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
                            }, 300);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              e.currentTarget.blur();
                            }
                          }}
                        />
                        <p className="text-right text-sm text-tone-500 mt-1">{orderNotes.length}/80</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div
                className="fixed bottom-0 left-0 bg-white right-0 mx-4 md:mx-6 lg:mx-8 px-6 md:px-8 lg:px-10 z-10 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]"
                style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
              >
                {bajoMinimo && (
                  <p className="mt-4 rounded-lg bg-danger-50 px-4 py-2 text-center text-sm md:text-base text-danger-700">
                    {t("minimumWarning", { amount: MINIMO_CARRITO.toFixed(2) })}
                  </p>
                )}
                <div className="w-full flex gap-3 md:gap-4 lg:gap-5 mt-6 md:mt-7 lg:mt-8 justify-between">
                  <div className="flex flex-col justify-center min-w-0">
                    <span className="text-tone-600 text-sm md:text-base lg:text-lg whitespace-nowrap">
                      {t("itemsCount", { count: totalItems })}
                    </span>
                    <div className="flex items-center justify-center w-fit text-2xl md:text-3xl lg:text-4xl font-medium text-black text-center">
                      ${cartDisplayTotal.toFixed(2)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      // Sin nombre, la comanda saldría como "Invitado": pedirlo como al pagar la cuenta
                      const tieneNombre = isAuthenticated
                        ? !!profile?.firstName
                        : !!(guestName || storedGuestName());
                      setIsNavigating(true);
                      navigateWithTable(tieneNombre ? "/order-confirm" : "/auth-selection?next=cart");
                    }}
                    disabled={deshabilitado || isNavigating}
                    className={`py-3 md:py-4 lg:py-5 text-even-evergreen rounded-full cursor-pointer font-normal h-fit shrink-0 flex items-center justify-center text-base md:text-lg lg:text-xl active:scale-95 transition-transform px-8 md:px-10 lg:px-12 bg-even-grass ${
                      deshabilitado || isNavigating ? "opacity-50 cursor-not-allowed" : "animate-pulse-button"
                    }`}
                  >
                    {isLoading || isNavigating ? (
                      <span className="flex items-center gap-2">
                        <AsteriskSpinner />
                        {isLoading ? t("submittingCta") : t("orderCta")}
                      </span>
                    ) : (
                      t("orderCta")
                    )}
                  </button>
                </div>
                {isPromoOnlyCart && (
                  <p className="text-right text-xs md:text-sm text-danger-600 mt-2">{t("promoOnlyWarning")}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
