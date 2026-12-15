"use client";

import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { TipPicker } from "@even/ui/diner";

// Pantallas de propina de "Cuenta completa" (R3a) y "Elegir monto" (M3).
// Montos, propina, mínimo y navegación vienen de tip-selection.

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
