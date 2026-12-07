"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Minus, Plus, X } from "lucide-react";
import { ItemCustomizations } from "@even/ui/diner";
import { lockScroll, unlockScroll } from "@/app/utils/scrollLock";
import { useCart } from "@/app/context/CartContext";
import { useTableNavigation } from "@/app/hooks/useTableNavigation";
import {
  parseCustomFields,
  type CartCustomField,
  type MenuItem,
  type MenuSection,
} from "@/app/types/menu";

// Platillo que ya se pidió en la mesa (cuenta o pedido del carrito)
export interface TableDish {
  item: string;
  menu_item_id: number | null;
  custom_fields: unknown;
  images?: string[] | null;
  is_promo_item?: boolean;
}

interface Reorderable {
  key: string;
  name: string;
  menuItem: MenuItem;
  image: string | null;
  customFields: CartCustomField[];
  price: number;
  extraPrice: number;
  unavailable: "out_of_stock" | "option" | null;
}

// Misma firma que FlexBill: platillo + opciones elegidas, sin importar el orden
function firma(menuItemId: number, fields: CartCustomField[]) {
  const norm = fields
    .map((f) => ({
      fieldId: String(f.fieldId),
      options: (f.selectedOptions || []).map((o) => `${o.optionId}x${o.quantity || 1}`).sort(),
    }))
    .sort((a, b) => a.fieldId.localeCompare(b.fieldId));
  return `${menuItemId}_${JSON.stringify(norm)}`;
}

interface ReorderModalProps {
  isOpen: boolean;
  onClose: () => void;
  dishes: TableDish[];
  menu: MenuSection[];
  showImages: boolean;
  tableNumber?: string;
}

export default function ReorderModal({ isOpen, onClose, dishes, menu, showImages, tableNumber }: ReorderModalProps) {
  const t = useTranslations("Ordering");
  const tc = useTranslations("Common");
  const { addItem } = useCart();
  const { navigateWithTable } = useTableNavigation();
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [agregando, setAgregando] = useState(false);
  const [error, setError] = useState(false);

  const items = useReorderables(dishes, menu);

  // La pantalla de atrás no se mueve mientras el modal está abierto
  useEffect(() => {
    if (!isOpen) return;
    lockScroll();
    return unlockScroll;
  }, [isOpen]);

  const cerrar = () => {
    setCantidades({});
    onClose();
  };
  const cambiar = (key: string, delta: number) =>
    setCantidades((c) => ({ ...c, [key]: Math.max(0, Math.min(20, (c[key] || 0) + delta)) }));

  const seleccionados = items.filter((i) => (cantidades[i.key] || 0) > 0 && !i.unavailable);
  const subtotal = seleccionados.reduce((sum, i) => sum + (i.price + i.extraPrice) * cantidades[i.key], 0);

  const reordenar = async () => {
    if (seleccionados.length === 0) return;
    setAgregando(true);
    setError(false);
    try {
      let todos = true;
      for (const i of seleccionados) {
        const ok = await addItem({
          menuItemId: i.menuItem.id,
          quantity: cantidades[i.key],
          customFields: i.customFields,
          extraPrice: i.extraPrice,
          price: i.price,
        });
        if (!ok) todos = false;
      }
      if (!todos) {
        setError(true);
        return;
      }
      setCantidades({});
      onClose();
      navigateWithTable("/cart");
    } finally {
      setAgregando(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/25 backdrop-blur-xs z-999 flex items-center justify-center" onClick={cerrar}>
      <div
        className="relative bg-even-evergreen/80 backdrop-blur-xl border border-white/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.5)] w-full mx-4 md:mx-12 lg:mx-28 rounded-4xl max-h-[65vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0">
          <div className="w-full flex justify-end">
            <button
              type="button"
              onClick={cerrar}
              className="p-2 md:p-3 lg:p-4 hover:bg-white/10 rounded-lg md:rounded-xl transition-colors mt-3 md:mt-4 lg:mt-5 mr-3 md:mr-4 lg:mr-5"
            >
              <X className="w-6 h-6 md:w-7 md:h-7 lg:w-8 lg:h-8 text-white" />
            </button>
          </div>
          <div className="px-6 md:px-8 lg:px-10 pb-4 md:pb-5 flex flex-col">
            <h2 className="text-lg md:text-xl lg:text-2xl text-white font-semibold leading-snug">{t("reorderCta")}</h2>
            {tableNumber && (
              <p className="text-sm md:text-base text-white/60 mt-0.5">{tc("tableLabel", { table: tableNumber })}</p>
            )}
            <p className="text-sm text-white mt-0.5">{t("reorderSubtitle")}</p>
          </div>
          <div className="border-t border-white/20" />
        </div>

        <div className="flex-1 overflow-y-auto px-6 md:px-8 lg:px-10 py-4 md:py-5">
          {items.length === 0 ? (
            <p className="text-white/70 text-base md:text-lg text-center py-8">{t("reorderEmpty")}</p>
          ) : (
            <div className="space-y-3 md:space-y-4">
              {items.map((i) => {
                const qty = cantidades[i.key] || 0;
                const seleccionado = qty > 0;
                const bloqueado = !!i.unavailable;
                return (
                  <div
                    key={i.key}
                    onClick={() => !bloqueado && !seleccionado && cambiar(i.key, 1)}
                    className={`flex items-center gap-3 md:gap-4 rounded-xl md:rounded-2xl p-3 md:p-4 border transition-all duration-200 ${
                      bloqueado
                        ? "opacity-50 cursor-not-allowed bg-white/5 border-white/10"
                        : seleccionado
                          ? "cursor-pointer bg-white/10 border-even-grass/70"
                          : "cursor-pointer bg-white/5 border-white/10"
                    }`}
                  >
                    <div
                      className="shrink-0 self-center"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (bloqueado) return;
                        cambiar(i.key, seleccionado ? -qty : 1);
                      }}
                    >
                      <div
                        className={`size-4 md:size-5 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                          seleccionado ? "bg-even-grass border-even-grass" : "bg-transparent border-white/40"
                        }`}
                      >
                        {seleccionado && <div className="size-1.5 md:size-2 rounded-full bg-white" />}
                      </div>
                    </div>

                    {showImages && (
                      <div className="shrink-0 relative">
                        <div className="size-16 md:size-20 rounded-sm overflow-hidden bg-tone-300">
                          <img
                            src={i.image || "/even/even-asterisk-evergreen.svg"}
                            alt=""
                            className={`w-full h-full ${i.image ? "object-cover" : "object-contain p-2"} ${bloqueado ? "blur-sm" : ""}`}
                          />
                        </div>
                        {i.unavailable === "out_of_stock" && (
                          <div className="absolute bottom-0.5 left-0.5">
                            <span className="bg-danger-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full tracking-wide">
                              {t("outOfStock")}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <h3 className="text-base md:text-lg text-white font-medium capitalize">{i.name}</h3>
                      {!showImages && i.unavailable === "out_of_stock" && (
                        <span className="inline-block bg-danger-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full tracking-wide">
                          {t("outOfStock")}
                        </span>
                      )}
                      {i.unavailable === "option" && (
                        <span className="inline-block bg-danger-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full tracking-wide">
                          {t("optionUnavailable")}
                        </span>
                      )}
                      <ItemCustomizations customFields={i.customFields} variant="dark" className="mt-0.5" />
                      <p className="text-xs md:text-sm text-white/60 mt-1">${(i.price + i.extraPrice).toFixed(2)}</p>
                    </div>

                    {seleccionado && (
                      <div className="flex items-center shrink-0 self-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => cambiar(i.key, -1)}
                          className="flex items-center justify-center size-7 md:size-8 rounded-full hover:bg-white/10 transition-colors"
                        >
                          <Minus className="size-4 md:size-5 text-white" />
                        </button>
                        <span className="text-base md:text-lg text-white w-6 text-center">{qty}</span>
                        <button
                          type="button"
                          onClick={() => cambiar(i.key, 1)}
                          className="flex items-center justify-center size-7 md:size-8 rounded-full hover:bg-white/10 transition-colors"
                        >
                          <Plus className="size-4 md:size-5 text-white" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="shrink-0 px-6 md:px-8 lg:px-10 py-4 md:py-5 border-t border-white/20">
          {error && <p className="text-danger-300 text-sm md:text-base text-center mb-3">{t("reorderError")}</p>}
          {seleccionados.length > 0 && (
            <p className="text-white/70 text-sm md:text-base text-right mb-3">
              {t("reorderSubtotal")} <span className="text-white font-semibold">${subtotal.toFixed(2)}</span>
            </p>
          )}
          <button
            type="button"
            onClick={reordenar}
            disabled={seleccionados.length === 0 || agregando}
            className="w-full bg-even-grass text-even-evergreen rounded-full py-3 md:py-4 text-base md:text-lg font-medium transition-all active:scale-95 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center gap-2"
          >
            {agregando && (
              <span className="size-4 md:size-5 border-2 border-even-evergreen/30 border-t-even-evergreen rounded-full animate-spin" />
            )}
            {t("reorderCta")}
          </button>
        </div>
      </div>
    </div>
  );
}

// Platillos de la mesa que se pueden volver a pedir, validados contra el menú actual
export function useReorderables(dishes: TableDish[], menu: MenuSection[]): Reorderable[] {
  return useMemo(() => {
    const porId = new Map<number, MenuItem>();
    for (const s of menu) for (const it of s.items || []) porId.set(it.id, it);

    const vistos = new Set<string>();
    const out: Reorderable[] = [];
    for (const d of dishes) {
      if (!d.menu_item_id || d.is_promo_item) continue;
      // Fuera del menú vigente (oculto, sin horario o borrado): no se ofrece
      const menuItem = porId.get(d.menu_item_id);
      if (!menuItem || menuItem.is_available === false) continue;

      const campos = Array.isArray(d.custom_fields) ? (d.custom_fields as CartCustomField[]) : [];
      const key = firma(menuItem.id, campos);
      if (vistos.has(key)) continue;
      vistos.add(key);

      // Opciones con su precio de hoy; si una ya no existe o está agotada, no se puede repetir
      const camposMenu = parseCustomFields(menuItem.custom_fields);
      let opcionInvalida = false;
      const customFields: CartCustomField[] = campos.map((f) => {
        const campoMenu = camposMenu.find((c) => String(c.id) === String(f.fieldId));
        return {
          ...f,
          selectedOptions: (f.selectedOptions || []).map((o) => {
            const opcion = campoMenu?.options?.find((op) => String(op.id) === String(o.optionId));
            if (!opcion || opcion.agotado) opcionInvalida = true;
            return { ...o, price: opcion ? Number(opcion.price) : o.price };
          }),
        };
      });

      const base = Number(menuItem.price);
      const price = menuItem.discount > 0 ? base * (1 - menuItem.discount / 100) : base;
      const extraPrice = customFields.reduce(
        (sum, f) => sum + f.selectedOptions.reduce((s, o) => s + o.price * (o.quantity || 1), 0),
        0,
      );

      out.push({
        key,
        name: menuItem.name,
        menuItem,
        image: menuItem.image_url || d.images?.[0] || null,
        customFields,
        price,
        extraPrice,
        unavailable: menuItem.is_out_of_stock ? "out_of_stock" : opcionInvalida ? "option" : null,
      });
    }
    return out;
  }, [dishes, menu]);
}
