"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Check, Store, TicketPercent, WifiOff } from "lucide-react";

// Resultado del apartado al entrar a pagar (modo carnicería). Mismo bottom
// sheet que OutOfStockModal; no se cierra tocando afuera.

export type HoldSheetState =
  | { kind: "unavailable"; lines: Array<{ name: string; detail: string }> }
  | {
      kind: "discount_not_allowed";
      lines: Array<{ name: string; detail: string }>;
    }
  | { kind: "price_changed" }
  // El sistema de la tienda rechazó el pedido (p. ej. su caja no está abierta)
  | { kind: "store_rejected" }
  // El sistema de la tienda no respondió
  | { kind: "store_unavailable" };

interface InventoryHoldSheetProps {
  state: HoldSheetState | null;
  onChoosePiece: () => void;
  onRemove: () => void;
  onAcknowledge: () => void;
  onBackToMenu: () => void;
  onRetry: () => void;
  busy?: boolean;
}

export default function InventoryHoldSheet({
  state,
  onChoosePiece,
  onRemove,
  onAcknowledge,
  onBackToMenu,
  onRetry,
  busy = false,
}: InventoryHoldSheetProps) {
  const t = useTranslations("InventoryHoldSheet");
  const tc = useTranslations("Common");

  useEffect(() => {
    document.body.style.overflow = state ? "hidden" : "unset";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [state]);

  if (!state) return null;

  const titulo =
    state.kind === "unavailable"
      ? t("unavailableTitle")
      : state.kind === "discount_not_allowed"
        ? t("discountNotAllowedTitle")
        : state.kind === "price_changed"
          ? t("priceChangedTitle")
          : state.kind === "store_rejected"
            ? t("storeRejectedTitle")
            : t("storeUnavailableTitle");

  // Fallas de la tienda: ícono arriba + "no se te cobró" como etiqueta
  const icono =
    state.kind === "store_rejected"
      ? Store
      : state.kind === "store_unavailable"
        ? WifiOff
        : state.kind === "discount_not_allowed"
          ? TicketPercent
          : null;
  const Icono = icono;

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-end justify-center bg-black/50">
      <div className="bg-white rounded-t-4xl w-full mx-4 md:mx-6 lg:mx-8 shadow-xl animate-slide-up">
        <div className="p-6 md:p-8 lg:p-10 max-w-2xl mx-auto">
          {Icono && (
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-warning-100 flex items-center justify-center">
                <Icono className="size-7 text-warning-600" strokeWidth={2} />
              </div>
            </div>
          )}
          <div className="flex justify-center mb-4 md:mb-5 lg:mb-6">
            <h2 className="text-2xl md:text-3xl lg:text-4xl font-semibold text-black text-center">
              {titulo}
            </h2>
          </div>

          <div className="space-y-4 md:space-y-5 lg:space-y-6">
            {state.kind === "unavailable" && (
              <>
                {state.lines.map((l, i) => (
                  <p
                    key={i}
                    className="text-tone-600 text-base md:text-lg lg:text-xl text-center"
                  >
                    <span className="font-medium text-black capitalize">
                      {l.name}
                    </span>{" "}
                    {l.detail}
                  </p>
                ))}
                <p className="text-tone-600 text-base md:text-lg lg:text-xl text-center">
                  {t("notCharged")}
                </p>
                <div className="bg-surface border border-stroke-soft/50 rounded-lg md:rounded-xl p-2 md:p-3 lg:p-4">
                  <p className="text-black font-medium text-center text-base md:text-lg lg:text-xl">
                    {t("chooseAnother")}
                  </p>
                </div>
              </>
            )}
            {state.kind === "discount_not_allowed" && (
              <>
                <p className="text-tone-600 text-base md:text-lg lg:text-xl text-center">
                  {t("discountNotAllowedBody")}
                </p>
                {state.lines.map((l, i) => (
                  <p
                    key={i}
                    className="font-medium text-black capitalize text-base md:text-lg lg:text-xl text-center"
                  >
                    {l.name}
                  </p>
                ))}
              </>
            )}
            {state.kind === "price_changed" && (
              <p className="text-tone-600 text-base md:text-lg lg:text-xl text-center">
                {t("priceChangedBody")}
              </p>
            )}
            {(state.kind === "store_rejected" ||
              state.kind === "store_unavailable") && (
              <>
                <p className="text-tone-600 text-base md:text-lg lg:text-xl text-center">
                  {state.kind === "store_rejected"
                    ? t("storeRejectedBody")
                    : t("storeUnavailableBody")}
                </p>
                <div className="flex justify-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-even-grass/20 px-3 py-1 text-sm md:text-base text-even-evergreen">
                    <Check className="size-4" strokeWidth={2.5} />
                    {t("notCharged")}
                  </span>
                </div>
              </>
            )}
          </div>

          {state.kind === "unavailable" && (
            <>
              <button
                onClick={onChoosePiece}
                disabled={busy}
                className="w-full mt-6 md:mt-8 lg:mt-10 bg-even-grass text-even-evergreen hover:opacity-90 text-base md:text-lg lg:text-xl py-3 md:py-4 lg:py-5 rounded-full transition-opacity disabled:opacity-60"
              >
                {t("choosePieceCta")}
              </button>
              <button
                onClick={onRemove}
                disabled={busy}
                className="w-full mt-3 text-base md:text-lg lg:text-xl text-black border border-black py-3 md:py-4 lg:py-5 rounded-full bg-white hover:bg-warm-100 transition-colors disabled:opacity-60"
              >
                {t("removeCta")}
              </button>
            </>
          )}
          {state.kind === "price_changed" && (
            <button
              onClick={onAcknowledge}
              className="w-full mt-6 md:mt-8 lg:mt-10 bg-even-grass text-even-evergreen hover:opacity-90 text-base md:text-lg lg:text-xl py-3 md:py-4 lg:py-5 rounded-full transition-opacity"
            >
              {tc("understood")}
            </button>
          )}
          {state.kind === "discount_not_allowed" && (
            <button
              onClick={onRemove}
              disabled={busy}
              className="w-full mt-6 md:mt-8 lg:mt-10 bg-even-grass text-even-evergreen hover:opacity-90 text-base md:text-lg lg:text-xl py-3 md:py-4 lg:py-5 rounded-full transition-opacity disabled:opacity-60"
            >
              {t("removeCta")}
            </button>
          )}
          {state.kind === "store_unavailable" && (
            <button
              onClick={onRetry}
              className="w-full mt-6 md:mt-8 lg:mt-10 bg-even-grass text-even-evergreen hover:opacity-90 text-base md:text-lg lg:text-xl py-3 md:py-4 lg:py-5 rounded-full transition-opacity"
            >
              {t("retryCta")}
            </button>
          )}
          {(state.kind === "store_unavailable" ||
            state.kind === "store_rejected") && (
            <button
              onClick={onBackToMenu}
              className={
                state.kind === "store_rejected"
                  ? "w-full mt-6 md:mt-8 lg:mt-10 bg-even-grass text-even-evergreen hover:opacity-90 text-base md:text-lg lg:text-xl py-3 md:py-4 lg:py-5 rounded-full transition-opacity"
                  : "w-full mt-3 text-base md:text-lg lg:text-xl text-black border border-black py-3 md:py-4 lg:py-5 rounded-full bg-white hover:bg-warm-100 transition-colors"
              }
            >
              {t("backToMenuCta")}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
