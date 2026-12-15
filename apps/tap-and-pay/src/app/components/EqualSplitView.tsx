"use client";

import { AsteriskSpinner } from "@even/ui";
import { Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { TipPicker } from "@even/ui/diner";

const MIN_PEOPLE = 2;
const MAX_PEOPLE = 50;
// A partir de aquí el anillo se queda en este número de segmentos.
const MAX_RING_SEGMENTS = 15;

const RADIUS = 86;
const STROKE = 22;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const TWEEN_MS = 320;

// Interpola el número de personas para que el anillo se reparta de forma
// continua (el segmento nuevo crece desde 0) en vez de empalmar arcos.
function useTweened(target: number) {
  const [value, setValue] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    if (from === target) return;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min((now - start) / TWEEN_MS, 1);
      const eased = 1 - Math.pow(1 - k, 3);
      current.current = from + (target - from) * eased;
      setValue(current.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return value;
}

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

type Segment = { start: number; length: number };

function ringSegments(p: number): {
  slice: number;
  yours: Segment;
  rest: Segment[];
} {
  const slice = CIRCUMFERENCE / p;
  const full = Math.floor(p);
  const rest: Segment[] = [];
  for (let i = 1; i < full; i++) rest.push({ start: i * slice, length: slice });
  const partial = CIRCUMFERENCE - full * slice;
  if (partial > 0.01) rest.push({ start: full * slice, length: partial });
  return { slice, yours: { start: 0, length: slice }, rest };
}

function SplitRing({ people }: { people: number }) {
  const { slice, yours, rest } = ringSegments(
    useTweened(Math.min(people, MAX_RING_SEGMENTS)),
  );
  // Separación entre segmentos: se achica con muchos para que sigan visibles.
  const gapFull = STROKE + Math.min(12, slice * 0.15);

  // El segmento que entra o sale se dibuja más delgado en proporción, así
  // crece desde un punto sin encimarse.
  const arc = (seg: Segment, color: string, key: string) => {
    const k = Math.min(1, seg.length / slice);
    if (k <= 0.01) return null;
    const gap = gapFull * k;
    const visible = Math.max(seg.length - gap, 0.001);
    return (
      <circle
        key={key}
        cx="100"
        cy="100"
        r={RADIUS}
        fill="none"
        stroke={color}
        strokeWidth={STROKE * k}
        strokeLinecap="round"
        strokeDasharray={`${visible} ${CIRCUMFERENCE - visible}`}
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
function tamanoMonto(monto: number) {
  const largo = monto.toFixed(2).length;
  if (largo <= 5) return "text-5xl md:text-6xl";
  if (largo === 6) return "text-4xl md:text-5xl";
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
              className={`text-white font-bold leading-tight ${tamanoMonto(share)}`}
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
            onClick={() => onPeopleChange(Math.max(MIN_PEOPLE, people - 1))}
            disabled={people <= MIN_PEOPLE}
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
            onClick={() => onPeopleChange(Math.min(MAX_PEOPLE, people + 1))}
            disabled={people >= MAX_PEOPLE}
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
