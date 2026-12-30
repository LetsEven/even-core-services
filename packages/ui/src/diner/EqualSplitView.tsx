"use client";

import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  RING_CIRCUMFERENCE,
  RING_RADIUS,
  RING_STROKE,
  useEqualSplit,
  useSplitRing,
  type RingSegment,
} from "./useEqualSplit";
import { AsteriskSpinner } from "../components/asterisk-spinner";
import TipPicker from "./TipPicker";

type Props = {
  tableNumber: string | null | undefined;
  remaining: number;
  share: number;
  people: number;
  onPeopleChange: (people: number) => void;
  tipPercentage: number;
  customTip: string;
  onTipPercentage: (percentage: number) => void;
  onCustomTipChange: (value: string) => void;
  tipAmount: number;
  total: number;
  isUnderMinimum: boolean;
  disabled: boolean;
  loading?: boolean;
  onContinue: () => void;
};

function SplitRing({ people }: { people: number }) {
  const { slice, yours, rest, gapFull } = useSplitRing(people);

  // El segmento que entra o sale se dibuja más delgado en proporción, así
  // crece desde un punto sin encimarse.
  const arc = (seg: RingSegment, color: string, key: string) => {
    const k = Math.min(1, seg.length / slice);
    if (k <= 0.01) return null;
    const gap = gapFull * k;
    const visible = Math.max(seg.length - gap, 0.001);
    return (
      <circle
        key={key}
        cx="100"
        cy="100"
        r={RING_RADIUS}
        fill="none"
        stroke={color}
        strokeWidth={RING_STROKE * k}
        strokeLinecap="round"
        strokeDasharray={`${visible} ${RING_CIRCUMFERENCE - visible}`}
        strokeDashoffset={-(seg.start + gap / 2)}
      />
    );
  };

  return (
    <svg viewBox="0 0 200 200" className="size-full -rotate-90" aria-hidden>
      {rest.map((s, i) => arc(s, "rgba(255,255,255,0.12)", `rest-${i}`))}
      {arc(yours, "var(--color-even-grass)", "yours")}
    </svg>
  );
}

// Más chico entre más dígitos, para que no se salga del círculo
function amountSize(amount: number) {
  const length = amount.toFixed(2).length;
  if (length <= 5) return "text-5xl md:text-6xl";
  if (length === 6) return "text-4xl md:text-5xl";
  return "text-3xl md:text-4xl";
}

export default function EqualSplitView({
  tableNumber,
  remaining,
  share,
  people,
  onPeopleChange,
  tipPercentage,
  customTip,
  onTipPercentage,
  onCustomTipChange,
  tipAmount,
  total,
  isUnderMinimum,
  disabled,
  loading = false,
  onContinue,
}: Props) {
  const t = useTranslations("TipSelectionPage");
  const tc = useTranslations("Common");
  const split = useEqualSplit({ people, onPeopleChange });
  const display = { fontFamily: "var(--font-jakarta), system-ui, sans-serif" };

  return (
    <div className="flex-1 flex flex-col">
      <div className="px-6 md:px-10 pt-2">
        <p className="text-even-grass/80 text-base">
          {tc("tableLabel", { table: tableNumber ?? "" })}
        </p>
        <h1
          className="text-white text-3xl md:text-4xl font-bold mt-1"
          style={display}
        >
          {t("splitTitle")}
        </h1>
      </div>

      <div className="flex-1 flex items-center justify-center py-6">
        <div className="relative size-64 md:size-72">
          <SplitRing people={people} />
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-white/80 text-sm md:text-base">
              {t("yourShareTitle")}
            </span>
            <span
              className={`text-white font-bold leading-tight ${amountSize(share)}`}
              style={display}
            >
              ${share.toFixed(2)}
            </span>
            <span className="text-white/80 text-sm md:text-base">
              {t("ofAmount", { amount: remaining.toFixed(2) })}
            </span>
          </div>
        </div>
      </div>

      <div
        className="bg-white rounded-t-4xl mx-4 md:mx-6 lg:mx-8 px-8 md:px-10 lg:px-12 pt-6"
        style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={split.decrement}
            disabled={!split.canDecrement}
            aria-label={t("fewerPeople")}
            className="size-14 rounded-full bg-even-offwhite text-even-evergreen flex items-center justify-center transition-transform active:scale-90 disabled:text-stroke-soft disabled:active:scale-100 cursor-pointer disabled:cursor-not-allowed"
          >
            <Minus className="size-6" />
          </button>
          <div className="flex items-baseline gap-2">
            <span
              className="text-even-evergreen text-4xl font-bold"
              style={display}
            >
              {people}
            </span>
            <span className="text-even-evergreen text-lg">
              {t("peopleUnit")}
            </span>
          </div>
          <button
            type="button"
            onClick={split.increment}
            disabled={!split.canIncrement}
            aria-label={t("morePeople")}
            className="size-14 rounded-full bg-even-grass text-even-evergreen flex items-center justify-center transition-transform active:scale-90 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="size-6" />
          </button>
        </div>

        <div className="mt-5">
          <TipPicker
            tipPercentage={tipPercentage}
            customTip={customTip}
            onTipPercentage={onTipPercentage}
            onCustomTipChange={onCustomTipChange}
          />
        </div>

        {isUnderMinimum && share > 0 && (
          <p className="text-danger-600 text-sm mt-3">
            {t("underMinimumWarning")}
          </p>
        )}

        <div className="border-t border-tone-200 mt-5 pt-5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="text-even-evergreen text-3xl font-bold"
                style={display}
              >
                ${total.toFixed(2)}
              </span>
            </div>
            {tipAmount > 0 && (
              <p className="text-stroke text-sm">
                {t("includesTip", { amount: tipAmount.toFixed(2) })}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onContinue}
            disabled={disabled || loading}
            className={`h-12 flex-1 rounded-full bg-even-grass text-even-evergreen text-[15px] font-medium flex items-center justify-center transition-all ${
              disabled
                ? "opacity-50 cursor-not-allowed"
                : "active:scale-95 cursor-pointer shadow-[0_0_0_4px_rgba(130,230,87,0.25)]"
            }`}
          >
            {loading ? (
              <AsteriskSpinner className="size-5" />
            ) : (
              t("continueCta")
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
