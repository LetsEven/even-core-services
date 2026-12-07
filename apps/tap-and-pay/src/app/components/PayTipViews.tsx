"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CircleAlert, X } from "lucide-react";
import { lockScroll, unlockScroll } from "@/app/utils/scrollLock";
import { useModalBackClose } from "@/app/hooks/useModalBackClose";
import { useTranslations } from "next-intl";

// Pantallas de propina de "Cuenta completa" (R3a) y "Elegir monto" (M3).
// Montos, propina, mínimo y navegación vienen de tip-selection.

const TIP_OPTIONS = [10, 15, 20];
// Lo mínimo que puede quedar pendiente al elegir monto (igual que el backend)
const MIN_REMAINING = 10;

// The slider moves in 10-cent steps and can't land exactly on the total:
// the last step snaps to it
function snapSliderCents(cents: number, maxCents: number) {
  return maxCents - cents < SLIDER_STEP_CENTS ? maxCents : cents;
}
const SLIDER_STEP_CENTS = 10;
const display = { fontFamily: "var(--font-jakarta), system-ui, sans-serif" };
const money = (n: number) => `$${n.toFixed(2)}`;

type TipProps = {
  tipPercentage: number;
  showCustomTip: boolean;
  customTip: string;
  onTipPercentage: (percentage: number) => void;
  onCustomTipOpen: () => void;
  onCustomTipClose: () => void;
  onCustomTipChange: (value: string) => void;
};

// Selector de propina común a todas las formas de pago
export function TipPicker({
  tipPercentage,
  customTip,
  onTipPercentage,
  onCustomTipChange,
}: Pick<
  TipProps,
  "tipPercentage" | "customTip" | "onTipPercentage" | "onCustomTipChange"
>) {
  const t = useTranslations("TipSelectionPage");
  const [modalOpen, setModalOpen] = useState(false);
  // Propina escrita a mano, incluida $0
  const customActivo = tipPercentage === 0 && customTip !== "";
  const pill = (on: boolean) =>
    `flex-1 min-w-0 h-10 md:h-11 lg:h-12 rounded-full text-sm text-even-evergreen border transition-colors cursor-pointer ${
      on ? "bg-even-grass border-even-grass" : "bg-white border-pill"
    }`;

  return (
    <>
      {customActivo ? (
        <div className="flex items-center gap-2">
          <span className="text-sm text-even-evergreen mr-auto">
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
            onClick={() => onTipPercentage(15)}
            className="size-10 md:size-11 lg:size-12 shrink-0 rounded-full bg-cream flex items-center justify-center cursor-pointer"
          >
            <X className="size-3.5 text-even-evergreen" strokeWidth={2.5} />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          <span className="text-sm text-even-evergreen shrink-0 mr-2">
            {t("tipLabel")}
          </span>
          {TIP_OPTIONS.map((p) => (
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
          initial={customActivo ? customTip : ""}
          onCancel={() => setModalOpen(false)}
          onConfirm={(valor) => {
            setModalOpen(false);
            // Vacío: no cambia nada; cualquier número (incluido 0) se guarda
            if (valor.trim() === "") return;
            onCustomTipChange(String(parseFloat(valor) || 0));
          }}
        />
      )}
    </>
  );
}

// Propina personalizada en un modal centrado en la parte visible de la
// pantalla, para que al abrir el teclado no se mueva lo de atrás.
function TipModal({
  initial,
  onCancel,
  onConfirm,
}: {
  initial: string;
  onCancel: () => void;
  onConfirm: (valor: string) => void;
}) {
  const t = useTranslations("TipSelectionPage");
  const [valor, setValor] = useState(initial);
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
    const medir = () => setArea({ top: vv.offsetTop, height: vv.height });
    medir();
    vv.addEventListener("resize", medir);
    vv.addEventListener("scroll", medir);
    return () => {
      vv.removeEventListener("resize", medir);
      vv.removeEventListener("scroll", medir);
    };
  }, []);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  useModalBackClose(true, () => onCancel());

  return (
    <>
      {/* Fondo más grande que la pantalla: en iOS cubre también detrás de las barras de Safari */}
      <div
        aria-hidden
        className="fixed inset-x-0 z-[998] bg-black/40"
        style={{ top: "-50vh", bottom: "-50vh" }}
        onClick={onCancel}
      />
      {/* El modal se centra en el área visible (sin el teclado) */}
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
              onConfirm(valor);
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
                  {valor || "0.00"}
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
                  value={valor}
                  onChange={(e) => {
                    const v = e.target.value.replace(",", ".");
                    if (v === "" || /^\d{0,5}(\.\d{0,2})?$/.test(v))
                      setValor(v);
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

function Hoja({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="bg-white rounded-t-4xl mx-4 md:mx-6 lg:mx-8 px-8 md:px-10 lg:px-12 pt-6 flex flex-col gap-5"
      style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
    >
      {children}
    </div>
  );
}

function Encabezado({
  tableNumber,
  title,
}: {
  tableNumber?: string | null;
  title: string;
}) {
  const tc = useTranslations("Common");
  // Mismos tamaños y colores que EqualSplitView ("Dividir cuenta")
  return (
    <div>
      <p className="text-even-grass/80 text-base">
        {tc("tableLabel", { table: tableNumber ?? "" })}
      </p>
      <h1
        className="text-white text-3xl md:text-4xl font-bold mt-1"
        style={display}
      >
        {title}
      </h1>
    </div>
  );
}

// Botón (i) del desglose del total, mismo en todas las formas de pago
export function InfoButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("TipSelectionPage");
  return (
    <button
      type="button"
      aria-label={t("breakdownAria")}
      onClick={onClick}
      className="shrink-0 self-center flex items-center justify-center cursor-pointer"
    >
      <CircleAlert className="size-4 text-tone-500" strokeWidth={2.3} />
    </button>
  );
}

// ---------------------------------------------------------------- R3a

type FullBillProps = TipProps & {
  tableNumber?: string | null;
  tableTotal: number;
  paidAmount: number;
  remaining: number;
  tipAmount: number;
  total: number;
  isUnderMinimum: boolean;
  onContinue: () => void;
};

export function FullBillTipView(props: FullBillProps) {
  const t = useTranslations("TipSelectionPage");
  const {
    tableNumber,
    paidAmount,
    remaining,
    tipAmount,
    total,
    isUnderMinimum,
    onContinue,
  } = props;
  const huboPagos = paidAmount > 0.005;

  return (
    <div className="flex-1 flex flex-col">
      <div className="flex-1 min-h-0 px-6 md:px-10 pt-2 pb-[22px] flex flex-col gap-8">
        <Encabezado tableNumber={tableNumber} title={t("closeBillTitle")} />

        {/* El total se centra en el espacio libre, haya barra o no */}
        <div className="flex-1 flex flex-col justify-center gap-1.5">
          <span className="text-[13px] text-sage">
            {t("totalToPayLabel")}
          </span>
          <span
            aria-live="polite"
            className="text-[64px] font-semibold tracking-[-0.04em] leading-none text-even-grass"
            style={display}
          >
            {money(total)}
          </span>
          {tipAmount > 0 && (
            <span className="text-[13px] text-cream">
              {t("remainingPlusTip", {
                remaining: money(remaining),
                tip: money(tipAmount),
              })}
            </span>
          )}
        </div>

        {huboPagos && (
          <div className="flex flex-col gap-2">
            <div aria-hidden className="flex gap-1 h-3.5">
              <span
                className="rounded-[7px] bg-evergreen-paid"
                style={{ flex: `${paidAmount} 1 0` }}
              />
              <span
                className="rounded-[7px] bg-even-grass"
                style={{ flex: `${remaining} 1 0` }}
              />
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-sage">
                {t("paidLegend", { amount: money(paidAmount) })}
              </span>
              <span className="text-cream">
                {t("remainingLegend", { amount: money(remaining) })}
              </span>
            </div>
          </div>
        )}
      </div>

      <Hoja>
        <TipPicker {...props} />
        {isUnderMinimum && (
          <p className="text-danger-600 text-sm -mt-1">
            {t("underMinimumWarning")}
          </p>
        )}
        <button
          type="button"
          onClick={onContinue}
          disabled={isUnderMinimum}
          className={`h-12 rounded-full bg-even-grass text-even-evergreen text-[15px] font-medium transition-all ${
            isUnderMinimum
              ? "opacity-50 cursor-not-allowed"
              : "active:scale-95 cursor-pointer shadow-[0_0_0_4px_rgba(130,230,87,0.28)]"
          }`}
        >
          {t("continueCta")}
        </button>
      </Hoja>
    </div>
  );
}

// ---------------------------------------------------------------- M3

type ChooseAmountProps = TipProps & {
  tableNumber?: string | null;
  tableTotal: number;
  paidAmount: number;
  remaining: number;
  amount: string;
  onAmountChange: (value: string) => void;
  amountOverMax: boolean;
  baseAmount: number;
  tipAmount: number;
  total: number;
  isUnderMinimum: boolean;
  onShowBreakdown: () => void;
  onContinue: () => void;
};

export function ChooseAmountTipView(props: ChooseAmountProps) {
  const t = useTranslations("TipSelectionPage");
  const {
    tableNumber,
    tableTotal,
    paidAmount,
    remaining,
    amount,
    onAmountChange,
    amountOverMax,
    baseAmount,
    tipAmount,
    total,
    isUnderMinimum,
    onShowBreakdown,
    onContinue,
  } = props;

  const huboPagos = paidAmount > 0.005;
  const vacio = baseAmount <= 0;
  // Se paga todo o queda lo suficiente para otro pago
  const remainingAfter = remaining - baseAmount;
  const leavesTooLittle =
    !vacio && remainingAfter > 0.005 && remainingAfter < MIN_REMAINING - 0.005;
  const deshabilitado = vacio || isUnderMinimum || leavesTooLittle;

  // Proporciones de la barra: lo pagado, lo restante y cuánto de lo restante cubre tu monto
  const pagadoPct =
    huboPagos && tableTotal > 0 ? (paidAmount / tableTotal) * 100 : 0;
  const restantePct = 100 - pagadoPct;
  const llenoPct =
    restantePct * Math.min(1, remaining > 0 ? baseAmount / remaining : 0);
  const maxCents = Math.round(remaining * 100);

  return (
    <div className="flex-1 flex flex-col">
      <div className="flex-1 min-h-0 px-6 md:px-10 pt-2 pb-[18px] flex flex-col justify-between gap-8">
        <Encabezado tableNumber={tableNumber} title={t("howMuchTitle")} />

        <div className="flex flex-col items-center gap-1">
          <label htmlFor="amount-input" className="text-[13px] text-sage">
            {t("amountInputLabel")}
          </label>
          <div
            className={`flex items-baseline border-b-2 px-1 pb-0.5 ${leavesTooLittle ? "border-coral-soft" : "border-even-grass"}`}
          >
            <span
              className="text-[52px] font-semibold text-cream"
              style={display}
            >
              $
            </span>
            <input
              id="amount-input"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => onAmountChange(e.target.value)}
              className="max-w-[200px] border-0 p-0 bg-transparent text-[52px] font-semibold tracking-[-0.03em] text-cream placeholder:text-evergreen-soft focus:outline-none"
              style={{
                ...display,
                width: `${Math.max(4, amount.length) * 0.62}em`,
                fontSize: 52,
                borderRadius: 0,
              }}
            />
          </div>
          <span
            aria-live="polite"
            className={`text-[13px] text-center ${leavesTooLittle ? "text-coral-soft" : amountOverMax ? "text-even-grass" : "text-sage"}`}
          >
            {leavesTooLittle
              ? t("remainingTooSmall")
              : amountOverMax
                ? t("maxReached", { amount: money(remaining) })
                : t("ofRemaining", { amount: money(remaining) })}
          </span>
        </div>

        <div className="flex flex-col gap-1">
          <div className="relative w-full h-11">
            <div
              aria-hidden
              className="absolute left-0 right-0 top-[17px] h-2.5 rounded-[5px] bg-evergreen-track"
            />
            {huboPagos && (
              <div
                aria-hidden
                className="absolute left-0 top-[17px] h-2.5 rounded-l-[5px] bg-evergreen-soft"
                style={{ width: `${pagadoPct}%` }}
              />
            )}
            <div
              aria-hidden
              className={`absolute top-[17px] h-2.5 bg-even-grass ${huboPagos ? "" : "rounded-l-[5px]"}`}
              style={{ left: `${pagadoPct}%`, width: `${llenoPct}%` }}
            />
            <span
              aria-hidden
              className="absolute top-2 size-7 rounded-full bg-even-grass border-[3px] border-cream shadow-[0_2px_8px_rgba(0,0,0,0.3)]"
              style={{ left: `calc(${pagadoPct + llenoPct}% - 14px)` }}
            />
            <input
              type="range"
              aria-label={t("amountInputLabel")}
              min={0}
              max={maxCents}
              step={SLIDER_STEP_CENTS}
              value={Math.round(baseAmount * 100)}
              onChange={(e) =>
                onAmountChange(
                  (
                    snapSliderCents(parseInt(e.target.value, 10), maxCents) /
                    100
                  ).toFixed(2),
                )
              }
              className="absolute top-0 h-11 opacity-0 cursor-pointer appearance-none m-0"
              style={{
                left: `calc(${pagadoPct}% - 14px)`,
                width: `calc(${restantePct}% + 28px)`,
              }}
            />
          </div>
          <div className="flex items-center justify-between">
            {huboPagos ? (
              <span className="text-xs text-sage">
                {t("paidLegend", { amount: money(paidAmount) })}
              </span>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => onAmountChange(remaining.toFixed(2))}
              className="h-9 px-0.5 bg-transparent text-even-grass text-xs underline underline-offset-[3px] cursor-pointer"
            >
              {t("payAllCta", { amount: money(remaining) })}
            </button>
          </div>
        </div>
      </div>

      <Hoja>
        <TipPicker {...props} />
        {isUnderMinimum && !vacio && (
          <p className="text-danger-600 text-sm -mt-1">
            {t("underMinimumWarning")}
          </p>
        )}
        <div className="flex items-center gap-4 border-t border-line-soft pt-3">
          <div className="flex-none min-w-[124px]">
            <div className="flex items-baseline gap-1">
              <span
                aria-live="polite"
                className="text-[26px] font-medium tracking-[-0.02em] text-even-evergreen"
              >
                {money(total)}
              </span>
              <InfoButton onClick={onShowBreakdown} />
            </div>
            <span className="text-xs text-ink-soft">
              {t("includesTip", { amount: tipAmount.toFixed(2) })}
            </span>
          </div>
          <button
            type="button"
            onClick={onContinue}
            disabled={deshabilitado}
            className={`flex-1 h-12 rounded-full text-[15px] font-medium transition-all ${
              vacio || leavesTooLittle
                ? "bg-line-soft text-ink-disabled cursor-not-allowed"
                : deshabilitado
                  ? "bg-even-grass text-even-evergreen opacity-50 cursor-not-allowed"
                  : "bg-even-grass text-even-evergreen active:scale-95 cursor-pointer"
            }`}
          >
            {vacio
              ? t("enterAmountCta")
              : leavesTooLittle
                ? t("adjustAmountCta")
                : t("continueCta")}
          </button>
        </div>
      </Hoja>
    </div>
  );
}
