"use client";

import { AsteriskSpinner } from "@even/ui";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { DishSkeleton } from "@/app/components/UI/Skeletons";
import { useOrderingAccess } from "@/app/hooks/useOrderingAccess";
import { useTableNavigation } from "@/app/hooks/useTableNavigation";
import { useCart } from "@/app/context/CartContext";
import { cartOrderService } from "@/app/services/cartOrder.service";
import {
  parseCustomFields,
  type CartCustomField,
  type CustomField,
  type MenuItem,
} from "@/app/types/menu";

type Seleccion = string[] | Record<string, number>;

// Sin minSelections: obligatorio = al menos 1 (igual que TO&P)
function minimoDe(field: CustomField) {
  if (field.type === "checkboxes" && (field.minSelections || 0) > 0) return field.minSelections as number;
  if (field.type === "dropdown" || field.type === "checkboxes") return field.required ? 1 : 0;
  return 0;
}

// Portado de /dish de Tap Order & Pay (sin reseñas).
export default function DishPage() {
  const t = useTranslations("Ordering");
  const params = useParams();
  const router = useRouter();
  const dishId = Number(params.id);
  const { ready, restaurant } = useOrderingAccess();
  const { navigateWithTable } = useTableNavigation();
  const { addItem } = useCart();
  // Viniendo del menú, el platillo ya está en memoria: sin skeleton
  const [dish, setDish] = useState<MenuItem | null | undefined>(() =>
    cartOrderService
      .menuEnMemoria(Number(params.restaurantId), Number(params.branchNumber))
      ?.flatMap((s) => s.items || [])
      .find((i) => i.id === dishId),
  );
  const [selecciones, setSelecciones] = useState<Record<string, Seleccion>>({});
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() =>
    dish ? Object.fromEntries(parseCustomFields(dish.custom_fields).map((f) => [f.id, true])) : {},
  );
  const [cantidad, setCantidad] = useState(1);
  const [notas, setNotas] = useState("");
  const [notesOpen, setNotesOpen] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const showImages = restaurant?.menu_show_images !== false;

  // Llega con el scroll del menú: arriba antes de pintar
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [dishId]);

  useEffect(() => {
    cartOrderService
      .getMenu(Number(params.restaurantId), Number(params.branchNumber))
      .then((menu) => {
        const found = menu.flatMap((s) => s.items || []).find((i) => i.id === dishId);
        setDish(found ?? null);
        if (found) {
          // Todas las secciones abiertas por defecto, como en TO&P
          setOpenSections(
            Object.fromEntries(parseCustomFields(found.custom_fields).map((f) => [f.id, true])),
          );
        }
      })
      .catch(() => setDish(null));
  }, [ready, params.restaurantId, params.branchNumber, dishId]);

  const fields = useMemo(() => (dish ? parseCustomFields(dish.custom_fields) : []), [dish]);
  const price = dish ? Number(dish.price) : 0;
  const discount = dish?.discount || 0;
  const basePrice = discount > 0 ? price * (1 - discount / 100) : price;

  const customFields: CartCustomField[] = useMemo(
    () =>
      fields
        .map((field) => {
          const sel = selecciones[field.id];
          let selectedOptions: CartCustomField["selectedOptions"] = [];
          if (field.type === "dropdown-quantity" && sel && !Array.isArray(sel)) {
            selectedOptions = Object.entries(sel)
              .filter(([, q]) => q > 0)
              .flatMap(([optionId, quantity]) => {
                const opt = field.options?.find((o) => o.id === optionId);
                return opt ? [{ optionId: opt.id, optionName: opt.name, price: opt.price, quantity }] : [];
              });
          } else if (Array.isArray(sel)) {
            selectedOptions = (field.options || [])
              .filter((o) => sel.includes(o.id))
              .map((o) => ({ optionId: o.id, optionName: o.name, price: o.price, quantity: 1 }));
          }
          return { fieldId: field.id, fieldName: field.name, fieldType: field.type, origin: field.origin, selectedOptions };
        })
        .filter((f) => f.selectedOptions.length > 0),
    [fields, selecciones],
  );

  const extraPrice = customFields.reduce(
    (sum, f) => sum + f.selectedOptions.reduce((s, o) => s + o.price * (o.quantity || 1), 0),
    0,
  );
  const importeTotal = (basePrice + extraPrice) * cantidad;
  const isFormValid = fields.every((f) => {
    const min = minimoDe(f);
    if (!min) return true;
    const sel = selecciones[f.id];
    return Array.isArray(sel) && sel.length >= min;
  });

  const toggleSection = (id: string) => setOpenSections((p) => ({ ...p, [id]: !p[id] }));
  const handleDropdownChange = (fieldId: string, optionId: string) =>
    setSelecciones((p) => {
      const sel = p[fieldId];
      const ya = Array.isArray(sel) && sel.includes(optionId);
      return { ...p, [fieldId]: ya ? [] : [optionId] };
    });
  const handleCheckboxChange = (field: CustomField, optionId: string) =>
    setSelecciones((p) => {
      const actual = (p[field.id] as string[]) || [];
      if (actual.includes(optionId)) return { ...p, [field.id]: actual.filter((x) => x !== optionId) };
      if (actual.length >= (field.maxSelections || 1)) return p;
      return { ...p, [field.id]: [...actual, optionId] };
    });
  const handleQuantityChange = (fieldId: string, optionId: string, q: number) =>
    setSelecciones((p) => {
      const actual = { ...((p[fieldId] && !Array.isArray(p[fieldId]) ? p[fieldId] : {}) as Record<string, number>) };
      if (q > 0) actual[optionId] = q;
      else delete actual[optionId];
      return { ...p, [fieldId]: actual };
    });

  const agregar = async () => {
    if (!dish || !isFormValid || dish.is_out_of_stock || guardando) return;
    setGuardando(true);
    const ok = await addItem({
      menuItemId: dish.id,
      quantity: cantidad,
      customFields,
      extraPrice,
      price: basePrice,
      specialInstructions: notas.trim() || null,
    });
    setGuardando(false);
    if (ok) navigateWithTable("/menu", true);
  };

  if (!ready || dish === undefined) return <DishSkeleton showImages={showImages} />;
  if (dish === null) {
    return (
      <div className="min-h-dvh bg-even-evergreen flex items-center justify-center text-white px-8 text-center">
        {t("dishNotFound")}
      </div>
    );
  }

  const resumenDeCampo = (field: CustomField) => {
    const sel = selecciones[field.id];
    if (field.type === "dropdown") {
      if (openSections[field.id]) return <span className="text-black text-sm md:text-base mt-1">{t("selectOption")}</span>;
      const opt = Array.isArray(sel) && sel.length > 0 ? field.options?.find((o) => o.id === sel[0]) : undefined;
      return opt ? (
        <span className="text-black text-sm md:text-base mt-1">{opt.name}</span>
      ) : (
        <span className="text-stroke text-sm md:text-base mt-1">{t("chooseOption")}</span>
      );
    }
    if (field.type === "dropdown-quantity") {
      const total = sel && !Array.isArray(sel) ? Object.values(sel).reduce((s, n) => s + n, 0) : 0;
      return total > 0 ? (
        <span className="text-black text-sm md:text-base mt-1">{t("productsSelected", { count: total })}</span>
      ) : (
        <span className="text-stroke text-sm md:text-base mt-1">{t("customizeExtras")}</span>
      );
    }
    const elegidos = (Array.isArray(sel) ? sel : []).length;
    const max = field.maxSelections || 1;
    const min = field.minSelections || 0;
    return elegidos > 0 && elegidos >= min ? (
      <span className="text-black text-sm md:text-base mt-1">{t("productsSelected", { count: elegidos })}</span>
    ) : (
      <span className="text-tone-600 text-sm md:text-base mt-1">
        {min > 0 && min >= max
          ? t("selectExactly", { count: max })
          : min > 0
            ? t("selectBetween", { min, max })
            : t("selectUpTo", { max })}
      </span>
    );
  };

  const etiquetaOpcion = (nombre: string, precio: number, agotado?: boolean) => (
    <div className="flex flex-col">
      <span className="text-black text-base md:text-lg lg:text-xl">{nombre}</span>
      {agotado ? (
        <span className="text-danger-600 font-medium text-[10px] md:text-xs uppercase tracking-wider">{t("outOfStock")}</span>
      ) : (
        precio > 0 && <span className="text-even-grass font-medium text-sm md:text-base lg:text-lg">+${precio.toFixed(2)}</span>
      )}
    </div>
  );

  return (
    <div className="min-h-dvh bg-white relative">
      {showImages && (
        <div className="absolute top-0 left-0 w-full h-96 md:h-112 lg:h-128 z-0">
          {dish.image_url ? (
            <img src={dish.image_url} alt="" className="absolute top-0 left-0 w-full h-full object-cover" />
          ) : (
            <div className="absolute top-0 left-0 w-full h-full bg-tone-300 flex items-center justify-center">
              <img src="/even/even-asterisk-evergreen.svg" alt="Even" className="w-24 md:w-32 h-24 md:h-32 object-contain" />
            </div>
          )}
          {dish.is_out_of_stock && (
            <div className="absolute bottom-22 z-10">
              <span className="bg-danger-600 text-white text-xs md:text-sm font-bold px-3 py-1 tracking-wide">
                {t("outOfStock")}
              </span>
            </div>
          )}
        </div>
      )}

      <header className="container mx-auto px-5 md:px-8 lg:px-10 pt-5 md:pt-7 lg:pt-9 relative z-10">
        <button
          type="button"
          onClick={() => router.back()}
          className="size-10 md:size-12 lg:size-14 rounded-full flex items-center justify-center bg-white/85 backdrop-blur-sm shadow-sm hover:scale-105 active:scale-95 transition-transform duration-200"
        >
          <ChevronLeft className="text-primary size-5 md:size-6 lg:size-7" />
        </button>
      </header>

      <main className={`${showImages ? "mt-64 md:mt-80 lg:mt-96" : "mt-2 md:mt-4"} relative z-10`}>
        <div className="bg-white rounded-t-4xl flex flex-col px-6 md:px-8 lg:px-10 pb-[100px] md:pb-[120px]">
          <div className="mt-8 md:mt-10 lg:mt-12">
            <div className="flex flex-col justify-between items-start mb-4 md:mb-6">
              <h2 className="text-3xl md:text-4xl lg:text-5xl font-medium text-black capitalize">{dish.name}</h2>
              {!showImages && dish.is_out_of_stock && (
                <span className="bg-danger-600 text-white text-xs md:text-sm font-bold px-3 py-1 tracking-wide mt-2">
                  {t("outOfStock")}
                </span>
              )}
              {discount > 0 ? (
                <div>
                  <h2 className="text-black line-through text-sm md:text-base lg:text-lg">${price.toFixed(2)} MXN</h2>
                  <span className="text-black text-xl md:text-2xl lg:text-3xl">${basePrice.toFixed(2)} MXN</span>
                </div>
              ) : (
                <h2 className="text-black text-xl md:text-2xl lg:text-3xl">${price.toFixed(2)} MXN</h2>
              )}
            </div>

            {dish.description && (
              <p className="text-black text-base md:text-lg lg:text-xl leading-relaxed mb-8 md:mb-10">{dish.description}</p>
            )}

            {fields.length > 0 && (
              <div className="grid gap-6 md:gap-8 mb-6 md:mb-8">
                {fields.map((field) => (
                  <div key={field.id}>
                    <div
                      className="flex justify-between items-center pb-2 md:pb-3 border-b border-stroke cursor-pointer"
                      onClick={() => toggleSection(field.id)}
                    >
                      <div className="flex flex-col flex-1">
                        <div className="flex justify-between items-start">
                          <h3 className="font-medium text-black text-xl md:text-2xl lg:text-3xl mb-4">{field.name}</h3>
                          {minimoDe(field) > 0 &&
                            (() => {
                              const sel = selecciones[field.id];
                              const has = Array.isArray(sel) && sel.length >= minimoDe(field);
                              return (
                                <div className={`rounded px-2 py-1 ${has ? "bg-tone-100" : "bg-positive-100"}`}>
                                  <span className={`text-sm md:text-base lg:text-lg font-normal ${has ? "text-tone-500" : "text-positive-600"}`}>
                                    {t("required")}
                                  </span>
                                </div>
                              );
                            })()}
                        </div>
                        <div className="flex justify-between items-center">
                          <div>{resumenDeCampo(field)}</div>
                          <div className="size-7 md:size-8 lg:size-9 bg-surface rounded-full flex items-center justify-center border border-stroke/50">
                            <ChevronDown
                              className={`size-5 md:size-6 lg:size-7 text-black transition-transform duration-250 ${openSections[field.id] ? "rotate-180" : ""}`}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {openSections[field.id] && (
                      <div className="mt-3 md:mt-4">
                        <div className="bg-white rounded-lg border border-stroke/30 shadow-lg overflow-hidden animate-in slide-in-from-top-2 duration-200">
                          {(field.options || []).map((option, index) => {
                            const ultimo = index === (field.options?.length ?? 0) - 1;
                            const sel = selecciones[field.id];
                            if (field.type === "dropdown-quantity") {
                              const qty = (sel && !Array.isArray(sel) ? sel[option.id] : 0) || 0;
                              return (
                                <div
                                  key={option.id}
                                  className={`flex items-center justify-between gap-2 md:gap-3 py-4 md:py-5 px-4 md:px-6 ${option.agotado ? "opacity-50" : ""} ${ultimo ? "" : "border-b border-stroke/20"}`}
                                >
                                  {etiquetaOpcion(option.name, option.price, option.agotado)}
                                  <div className="flex items-center gap-3">
                                    <button
                                      type="button"
                                      onClick={() => handleQuantityChange(field.id, option.id, Math.max(0, qty - 1))}
                                      disabled={qty <= 0 || option.agotado}
                                      className="w-8 h-8 md:w-9 md:h-9 bg-surface hover:bg-even-grass/20 rounded-full flex items-center justify-center border border-stroke/50 transition-colors duration-200 disabled:opacity-40"
                                    >
                                      <span className="text-lg font-medium text-stroke">−</span>
                                    </button>
                                    <span className="text-lg md:text-xl font-medium text-black min-w-8 text-center">{qty}</span>
                                    <button
                                      type="button"
                                      onClick={() => !option.agotado && handleQuantityChange(field.id, option.id, qty + 1)}
                                      disabled={option.agotado}
                                      className="w-8 h-8 md:w-9 md:h-9 bg-surface hover:bg-even-grass/20 rounded-full flex items-center justify-center border border-stroke/50 transition-colors duration-200 disabled:opacity-40"
                                    >
                                      <span className="text-lg font-medium text-stroke">+</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            }
                            const marcada = Array.isArray(sel) && sel.includes(option.id);
                            const esRadio = field.type === "dropdown";
                            const lleno =
                              !esRadio && !marcada && Array.isArray(sel) && sel.length >= (field.maxSelections || 1);
                            const deshabilitada = !!option.agotado || lleno;
                            return (
                              <div
                                key={option.id}
                                onClick={() =>
                                  !deshabilitada &&
                                  (esRadio ? handleDropdownChange(field.id, option.id) : handleCheckboxChange(field, option.id))
                                }
                                className={`flex items-center justify-between gap-2 md:gap-3 py-4 md:py-5 px-4 md:px-6 transition-colors duration-200 ${
                                  deshabilitada ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-surface"
                                } ${marcada ? "bg-even-grass/10" : ""} ${ultimo ? "" : "border-b border-stroke/20"}`}
                              >
                                {etiquetaOpcion(option.name, option.price, option.agotado)}
                                <input
                                  type={esRadio ? "radio" : "checkbox"}
                                  checked={marcada}
                                  disabled={deshabilitada}
                                  readOnly
                                  className={`${esRadio ? "myradio" : "mycheckbox"} md:scale-125 lg:scale-150 pointer-events-none`}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="text-black">
              <div className="flex justify-between items-center gap-3 cursor-pointer" onClick={() => setNotesOpen((p) => !p)}>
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
                    placeholder={t("notesPlaceholder")}
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    maxLength={60}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                  />
                  <p className="text-right text-sm text-tone-400 mt-1">{notas.length}/60</p>
                </div>
              )}
            </div>

            <div
              className="fixed bottom-0 left-0 right-0 z-10 flex items-center gap-3 px-4 md:px-6 lg:px-8 pt-4 md:pt-5"
              style={{
                paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
                background: "rgba(255, 255, 255, 0.75)",
                backdropFilter: "blur(20px)",
                WebkitBackdropFilter: "blur(20px)",
              }}
            >
              <div className={`items-center bg-white border border-tone-300 rounded-2xl shadow-sm shrink-0 ${guardando ? "hidden" : "flex"}`}>
                <button
                  type="button"
                  onClick={() => setCantidad((q) => Math.max(1, q - 1))}
                  className="w-12 h-12 md:w-14 md:h-14 flex items-center justify-center text-black text-xl font-light active:scale-90 transition-transform"
                >
                  −
                </button>
                <span className="w-8 text-center text-base md:text-lg font-medium text-black select-none">{cantidad}</span>
                <button
                  type="button"
                  onClick={() => setCantidad((q) => Math.min(20, q + 1))}
                  className="w-12 h-12 md:w-14 md:h-14 flex items-center justify-center text-black text-xl font-light active:scale-90 transition-transform"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={agregar}
                disabled={!isFormValid || guardando || !!dish.is_out_of_stock}
                className={`flex-1 text-even-evergreen py-3.5 md:py-4 lg:py-5 rounded-2xl flex items-center justify-center gap-2 ${
                  dish.is_out_of_stock
                    ? "bg-tone-400"
                    : guardando
                      ? "bg-even-grass opacity-70 cursor-wait"
                    : isFormValid
                      ? "bg-even-grass active:scale-95 transition-transform"
                      : "bg-tone-400 cursor-not-allowed opacity-60"
                }`}
              >
                {guardando && <AsteriskSpinner className="size-5 md:size-6" />}
                <span className="text-base md:text-lg font-medium">
                  {dish.is_out_of_stock
                    ? t("outOfStock")
                    : guardando
                      ? t("addingCta")
                      : t("addToCartCta", { amount: importeTotal.toFixed(2) })}
                </span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
