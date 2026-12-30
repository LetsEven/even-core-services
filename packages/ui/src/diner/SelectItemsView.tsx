"use client";

import { useState, type ReactNode } from "react";
import { Check, ChevronDown, Minus } from "lucide-react";
import { useTranslations } from "next-intl";
import TipPicker, { type TipPickerProps } from "./TipPicker";
import { InfoButton } from "./PayTipViews";
import { avatarColor } from "./avatarColor";

// "Elige lo tuyo": platillos con varias piezas se abren para pagar solo algunas.

const display = { fontFamily: "var(--font-jakarta), system-ui, sans-serif" };
const money = (n: number) => `$${n.toFixed(2)}`;

export type SelectableDish = {
  id: string;
  item: string;
  quantity: number;
  price: number;
  extra_price: number;
  images?: string[];
  payment_status?: string;
  cartOrder?: { paidBy: string | null };
  /** Texto antes de la cantidad, p. ej. quién lo pidió. */
  note?: string;
  /** Si la app ya sabe que no cabe en lo que falta; sin valor se calcula aquí. */
  blocked?: boolean;
};

// id → índices de las piezas elegidas
export type PieceSelection = Record<string, number[]>;

type Props = TipPickerProps & {
  tableNumber?: string | null;
  dishes: SelectableDish[];
  selection: PieceSelection;
  onSelectionChange: (selection: PieceSelection) => void;
  showImages: boolean;
  /** false: cada platillo se paga completo, sin elegir piezas. */
  allowPieces?: boolean;
  /** Control junto al título, p. ej. el filtro por comensal. */
  headerSlot?: ReactNode;
  remaining: number;
  baseAmount: number;
  tipAmount: number;
  total: number;
  isUnderMinimum: boolean;
  exceedsRemaining: boolean;
  heldAmount: number;
  onShowBreakdown: () => void;
  onContinue: () => void;
};

const unitPrice = (d: SelectableDish) => d.price + (d.extra_price || 0);

const fotoDe = (d: SelectableDish, showImages: boolean) =>
  showImages ? d.images?.[0] : undefined;

function QtyBadge({ qty, className = "" }: { qty: number; className?: string }) {
  return (
    <span
      className={`min-w-5 h-5 px-[5px] rounded-[10px] bg-even-evergreen text-even-grass text-[11px] font-medium flex items-center justify-center ${className}`}
    >
      ×{qty}
    </span>
  );
}

// Solo con foto; sin foto no hay cuadro
function Thumb({ dish, foto }: { dish: SelectableDish; foto: string }) {
  return (
    <span aria-hidden className="relative size-11 shrink-0">
      <img src={foto} alt="" className="size-full rounded-xl object-cover" />
      {dish.quantity > 1 && (
        <QtyBadge
          qty={dish.quantity}
          className="absolute -right-[5px] -bottom-[5px] border-2 border-white"
        />
      )}
    </span>
  );
}

export default function SelectItemsView(props: Props) {
  const t = useTranslations("TipSelectionPage");
  const tc = useTranslations("Common");
  const {
    tableNumber,
    dishes,
    selection,
    onSelectionChange,
    showImages,
    allowPieces = true,
    headerSlot,
    remaining,
    baseAmount,
    tipAmount,
    total,
    isUnderMinimum,
    exceedsRemaining,
    heldAmount,
    onShowBreakdown,
    onContinue,
  } = props;
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const open = dishes.filter((d) => d.payment_status !== "paid");
  const paid = dishes.filter((d) => d.payment_status === "paid");
  const count = Object.values(selection).reduce((s, p) => s + p.length, 0);
  const vacio = count === 0;
  const deshabilitado =
    vacio || baseAmount <= 0 || exceedsRemaining || isUnderMinimum;

  const setPieces = (id: string, pieces: number[]) =>
    onSelectionChange({ ...selection, [id]: pieces });
  // Una pieza más no cabe en lo que falta
  const noCabe = (d: SelectableDish) =>
    baseAmount + unitPrice(d) - remaining > 0.005;

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="shrink-0 px-6 md:px-10 pt-2 pb-4 flex items-end justify-between gap-4">
        <div>
          <p className="text-even-grass/80 text-base">
            {tc("tableLabel", { table: tableNumber ?? "" })}
          </p>
          <h1
            className="text-white text-3xl md:text-4xl font-bold mt-1"
            style={display}
          >
            {t("chooseYoursTitle")}
          </h1>
        </div>
        <div className="flex flex-col items-end">
          {headerSlot}
          <span className="text-xs text-sage leading-8 whitespace-nowrap">
            {t("pendingLegend", { amount: money(remaining) })}
          </span>
        </div>
      </div>

      <div className="flex-1 min-h-0 bg-white rounded-t-[28px] mx-4 md:mx-6 lg:mx-8 pt-2.5 flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto px-4 flex flex-col gap-0.5">
          {open.map((d) => {
            const piezas = selection[d.id] || [];
            const n = piezas.length;
            const multi = allowPieces && d.quantity > 1;
            const full = n === d.quantity;
            const partial = n > 0 && !full;
            const on = n > 0;
            const abierto = multi && !!expanded[d.id];
            const todas = Array.from({ length: d.quantity }, (_, i) => i);
            // Sin nada elegido, si ni una pieza cabe se bloquea
            const bloqueado = !on && (d.blocked ?? noCabe(d));
            const setAll = (v: boolean) => setPieces(d.id, v ? todas : []);
            const foto = fotoDe(d, showImages);

            return (
              <div
                key={d.id}
                className={`rounded-2xl transition-colors ${
                  on ? "bg-grass-tint" : abierto ? "bg-row-open" : ""
                } ${bloqueado ? "opacity-50" : ""}`}
              >
                <div className="min-h-16 flex items-center pr-2">
                  <button
                    type="button"
                    disabled={bloqueado && !multi}
                    aria-expanded={multi ? abierto : undefined}
                    aria-pressed={multi ? undefined : on}
                    onClick={() =>
                      multi
                        ? setExpanded({ ...expanded, [d.id]: !abierto })
                        : setAll(!on)
                    }
                    className="flex-1 min-w-0 min-h-16 py-2 pl-2 pr-1 flex items-center gap-3 text-left text-even-evergreen bg-transparent cursor-pointer disabled:cursor-not-allowed"
                  >
                    {foto && <Thumb dish={d} foto={foto} />}
                    <span className="flex flex-col gap-0.5 mr-auto min-w-0">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[15px] font-medium capitalize truncate">
                          {d.item}
                        </span>
                        {!foto && multi && <QtyBadge qty={d.quantity} />}
                      </span>
                      <span
                        className={`flex items-center gap-1 text-xs whitespace-nowrap ${
                          partial ? "text-grass-ink" : "text-ink-soft"
                        }`}
                      >
                        {d.note && <span className="truncate">{d.note} ·</span>}
                        {bloqueado
                          ? t("itemExceedsRemainingBadge")
                          : multi
                            ? partial
                              ? t("piecesOfYours", { n, total: d.quantity })
                              : abierto
                                ? t("hidePieces")
                                : t("showPieces")
                            : t("qtyShort", { n: d.quantity })}
                        {multi && !bloqueado && (
                          <ChevronDown
                            aria-hidden
                            className={`size-3 transition-transform ${abierto ? "rotate-180" : ""}`}
                            strokeWidth={2}
                          />
                        )}
                      </span>
                    </span>
                    <span className="text-[15px] shrink-0">
                      {money(unitPrice(d) * (on ? n : d.quantity))}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={bloqueado}
                    aria-pressed={on}
                    aria-label={
                      full
                        ? t("removeItemAria", { name: d.item })
                        : t("selectItemAria", { name: d.item })
                    }
                    onClick={() => setAll(!full)}
                    className="size-11 shrink-0 flex items-center justify-center bg-transparent cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span
                      aria-hidden
                      className={`size-7 rounded-full border-2 flex items-center justify-center ${
                        on
                          ? "bg-even-evergreen border-even-evergreen"
                          : "bg-white border-check"
                      }`}
                    >
                      {full && (
                        <Check
                          className="size-3.5 text-even-grass"
                          strokeWidth={3}
                        />
                      )}
                      {partial && (
                        <Minus
                          className="size-3 text-even-grass"
                          strokeWidth={3}
                        />
                      )}
                    </span>
                  </button>
                </div>

                {abierto && (
                  <div
                    className={`flex flex-col gap-0.5 pr-2 pb-2 ${foto ? "pl-16" : "pl-2"}`}
                  >
                    {todas.map((i) => {
                      const uOn = piezas.includes(i);
                      const uBloqueada = !uOn && noCabe(d);
                      return (
                        <button
                          key={i}
                          type="button"
                          disabled={uBloqueada}
                          aria-pressed={uOn}
                          onClick={() =>
                            setPieces(
                              d.id,
                              uOn
                                ? piezas.filter((p) => p !== i)
                                : [...piezas, i],
                            )
                          }
                          className={`min-h-[46px] flex items-center gap-2.5 border-t border-dashed text-left text-even-evergreen bg-transparent cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 animate-[unit-in_.18s_ease-out] ${
                            on ? "border-grass-line" : "border-line-soft"
                          }`}
                        >
                          <span className="text-sm mr-auto capitalize">
                            {t("pieceLabel", { name: d.item, n: i + 1 })}
                          </span>
                          <span
                            className={`text-sm ${uOn ? "text-even-evergreen" : "text-ink-soft"}`}
                          >
                            {money(unitPrice(d))}
                          </span>
                          <span className="w-11 flex justify-center shrink-0">
                            <span
                              aria-hidden
                              className={`size-6 rounded-[7px] border-2 flex items-center justify-center ${
                                uOn
                                  ? "bg-even-evergreen border-even-evergreen"
                                  : "bg-white border-check"
                              }`}
                            >
                              {uOn && (
                                <Check
                                  className="size-3 text-even-grass"
                                  strokeWidth={3.5}
                                />
                              )}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {open.length === 0 && (
            <p className="text-sm text-ink-soft text-center py-6">
              {t("noPendingItems")}
            </p>
          )}

          {paid.length > 0 && (
            <>
              <p className="mt-2.5 mb-0.5 mx-2 text-xs text-ink-soft">
                {t("alreadyPaidLabel")}
              </p>
              {paid.map((d) => {
                const quien = d.cartOrder?.paidBy?.trim();
                const foto = fotoDe(d, showImages);
                return (
                  <div
                    key={d.id}
                    className="min-h-[52px] flex items-center gap-3 pl-2 pr-4 text-ink-soft"
                  >
                    {foto && (
                      <img
                        src={foto}
                        alt=""
                        aria-hidden
                        className="w-11 h-8 shrink-0 rounded-[10px] object-cover opacity-60"
                      />
                    )}
                    <span className="text-sm mr-auto line-through capitalize truncate">
                      {d.quantity > 1 ? `${d.quantity} × ${d.item}` : d.item}
                    </span>
                    <span className="text-sm shrink-0">
                      {money(unitPrice(d) * d.quantity)}
                    </span>
                    {quien ? (
                      <span
                        aria-label={t("paidByAria", { name: quien })}
                        className={`size-7 shrink-0 rounded-full text-white text-xs font-medium flex items-center justify-center ${avatarColor(quien)}`}
                      >
                        {quien.charAt(0).toUpperCase()}
                      </span>
                    ) : (
                      <span
                        aria-label={t("paidItemBadge")}
                        className="size-7 shrink-0 rounded-full bg-line-soft flex items-center justify-center"
                      >
                        <Check
                          className="size-3.5 text-ink-soft"
                          strokeWidth={3}
                        />
                      </span>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>

        <div
          className="shrink-0 px-6 pt-2.5 flex flex-col gap-2.5 border-t border-line-soft"
          style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
        >
          <TipPicker {...props} />
          {heldAmount > 0 && (
            <p className="text-danger-600 text-sm">
              {t("someoneIsPaying", { amount: heldAmount.toFixed(2) })}
            </p>
          )}
          {exceedsRemaining ? (
            <p className="text-danger-600 text-sm">
              {t("selectionExceedsRemaining", {
                amount: remaining.toFixed(2),
              })}
            </p>
          ) : (
            isUnderMinimum &&
            !vacio && (
              <p className="text-danger-600 text-sm">
                {t("underMinimumWarning")}
              </p>
            )
          )}
          <div className="flex items-center gap-4">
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
                {t("itemsAndTip", { count, tip: money(tipAmount) })}
              </span>
            </div>
            <button
              type="button"
              onClick={onContinue}
              disabled={deshabilitado}
              className={`flex-1 h-12 rounded-full text-[15px] font-medium transition-all ${
                vacio
                  ? "bg-line-soft text-ink-disabled cursor-not-allowed"
                  : deshabilitado
                    ? "bg-even-grass text-even-evergreen opacity-50 cursor-not-allowed"
                    : "bg-even-grass text-even-evergreen active:scale-95 cursor-pointer"
              }`}
            >
              {vacio ? t("chooseItemsCta") : t("continueCta")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
