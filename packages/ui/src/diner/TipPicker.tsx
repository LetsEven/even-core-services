"use client";

import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { DEFAULT_TIP_PERCENTAGE, TIP_PRESETS } from "@even/payments";
import { lockScroll, unlockScroll } from "../lib/scroll-lock";
import { useModalBackClose } from "../lib/use-modal-back-close";

const display = { fontFamily: "var(--font-jakarta), system-ui, sans-serif" };

export type TipPickerProps = {
  tipPercentage: number;
  customTip: string;
  onTipPercentage: (percentage: number) => void;
  onCustomTipChange: (value: string) => void;
  /** Estilo del texto "Propina"; por defecto el de Tap & Pay. */
  labelClassName?: string;
};

/** Selector de propina común a todas las apps de comensal: % rápidos + monto libre en modal. */
export default function TipPicker({
  tipPercentage,
  customTip,
  onTipPercentage,
  onCustomTipChange,
  labelClassName = "text-sm text-even-evergreen",
}: TipPickerProps) {
  const t = useTranslations("TipPicker");
  const [modalOpen, setModalOpen] = useState(false);
  // Propina escrita a mano, incluida $0
  const customActive = tipPercentage === 0 && customTip !== "";
  const pill = (on: boolean) =>
    `flex-1 min-w-0 h-10 md:h-11 lg:h-12 rounded-full text-sm text-even-evergreen border transition-colors cursor-pointer ${
      on ? "bg-even-grass border-even-grass" : "bg-white border-pill"
    }`;

  return (
    <>
      {customActive ? (
        <div className="flex items-center gap-2">
          <span className={`${labelClassName} mr-auto`}>
            {t("customTipLabel")}
          </span>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="w-[120px] h-10 md:h-11 lg:h-12 rounded-full border border-pill px-4 text-base text-even-evergreen bg-white text-left cursor-pointer"
          >
            {customTip}
          </button>
          <button
            type="button"
            aria-label={t("backToPercentages")}
            onClick={() => onTipPercentage(DEFAULT_TIP_PERCENTAGE)}
            className="size-10 md:size-11 lg:size-12 shrink-0 rounded-full bg-cream flex items-center justify-center cursor-pointer"
          >
            <X className="size-3.5 text-even-evergreen" strokeWidth={2.5} />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          <span className={`${labelClassName} shrink-0 mr-2`}>
            {t("tipLabel")}
          </span>
          {TIP_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={tipPercentage === p}
              onClick={() => onTipPercentage(p)}
              className={pill(tipPercentage === p)}
            >
              {p}%
            </button>
          ))}
          <button
            type="button"
            aria-pressed={false}
            onClick={() => setModalOpen(true)}
            className={pill(false)}
          >
            $
          </button>
        </div>
      )}

      {modalOpen && (
        <TipModal
          initial={customActive ? customTip : ""}
          onCancel={() => setModalOpen(false)}
          onConfirm={(value) => {
            setModalOpen(false);
            // Vacío: no cambia nada; cualquier número (incluido 0) se guarda
            if (value.trim() === "") return;
            onCustomTipChange(String(parseFloat(value) || 0));
          }}
        />
      )}
    </>
  );
}

// Centrado en el área visible, para que al abrir el teclado no se mueva lo de atrás
function TipModal({
  initial,
  onCancel,
  onConfirm,
}: {
  initial: string;
  onCancel: () => void;
  onConfirm: (value: string) => void;
}) {
  const t = useTranslations("TipPicker");
  const [value, setValue] = useState(initial);
  const [area, setArea] = useState<{ top: number; height: number } | null>(
    null,
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    lockScroll();
    return unlockScroll;
  }, []);

  // El área visible cambia cuando sube o baja el teclado
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const measure = () => setArea({ top: vv.offsetTop, height: vv.height });
    measure();
    vv.addEventListener("resize", measure);
    vv.addEventListener("scroll", measure);
    return () => {
      vv.removeEventListener("resize", measure);
      vv.removeEventListener("scroll", measure);
    };
  }, []);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  useModalBackClose(true, () => onCancel());

  return (
    <>
      {/* Más grande que la pantalla: en iOS cubre también detrás de las barras de Safari */}
      <div
        aria-hidden
        className="fixed inset-x-0 z-[998] bg-black/40"
        style={{ top: "-50vh", bottom: "-50vh" }}
        onClick={onCancel}
      />
      <div
        className="fixed inset-x-0 z-[999] flex items-center justify-center px-6 pointer-events-none"
        style={
          area ? { top: area.top, height: area.height } : { top: 0, bottom: 0 }
        }
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tip-modal-title"
          className="w-full max-w-sm bg-white rounded-[28px] px-6 pt-5 pb-6 flex flex-col gap-5 pointer-events-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <h2
              id="tip-modal-title"
              className="text-[32px] font-semibold text-even-evergreen"
              style={display}
            >
              {t("tipLabel")}
            </h2>
            <button
              type="button"
              aria-label={t("closeCta")}
              onClick={onCancel}
              className="size-11 rounded-full bg-cream flex items-center justify-center cursor-pointer"
            >
              <X className="size-3.5 text-even-evergreen" strokeWidth={2.5} />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onConfirm(value);
            }}
            className="flex flex-col gap-5"
          >
            <div className="flex items-baseline justify-center border-b-2 border-even-grass px-1 pb-1">
              <span
                className="text-[32px] font-semibold text-even-evergreen"
                style={display}
              >
                $
              </span>
              {/* El texto invisible da el ancho: "$" y monto quedan centrados juntos */}
              <span className="inline-grid">
                <span
                  aria-hidden
                  className="invisible col-start-1 row-start-1 whitespace-pre text-[32px] font-semibold"
                  style={display}
                >
                  {value || "0.00"}
                </span>
                <input
                  ref={inputRef}
                  type="text"
                  size={1}
                  inputMode="decimal"
                  pattern="[0-9]*[.]?[0-9]*"
                  enterKeyHint="done"
                  autoComplete="off"
                  placeholder="0.00"
                  value={value}
                  onChange={(e) => {
                    const v = e.target.value.replace(",", ".");
                    if (v === "" || /^\d{0,5}(\.\d{0,2})?$/.test(v))
                      setValue(v);
                  }}
                  className="col-start-1 row-start-1 w-full min-w-0 border-0 p-0 bg-transparent text-[32px] font-semibold text-even-evergreen placeholder:text-sage-muted focus:outline-none"
                  // fontSize inline: la regla global de input lo fija en 16px
                  style={{ ...display, borderRadius: 0, fontSize: 32 }}
                />
              </span>
            </div>

            <button
              type="submit"
              aria-label={t("confirmCta")}
              className="h-14 rounded-full bg-even-grass text-even-evergreen flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
            >
              <Check className="size-6" strokeWidth={2.5} />
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
