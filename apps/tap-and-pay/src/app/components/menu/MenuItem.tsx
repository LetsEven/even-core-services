"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Minus, Plus } from "lucide-react";
import { useCart } from "@/app/context/CartContext";
import { useTableNavigation } from "@/app/hooks/useTableNavigation";
import { useFlyToCart } from "@/app/hooks/useFlyToCart";
import { parseCustomFields, type MenuItem as MenuItemDB } from "@/app/types/menu";

interface MenuItemProps {
  item: MenuItemDB;
  showImages: boolean;
}

// Portado de MenuItem de Tap Order & Pay (mismo diseño y contador +/−).
function MenuItem({ item, showImages }: MenuItemProps) {
  const t = useTranslations("Ordering");
  const { items: cartItems, addItem, setQuantity } = useCart();
  const { navigateWithTable } = useTableNavigation();
  const { flyToCart } = useFlyToCart();
  const plusButtonRef = useRef<HTMLDivElement>(null);
  const isAddingRef = useRef(false);
  const isRemovingRef = useRef(false);
  const [localQuantity, setLocalQuantity] = useState(0);
  const [isPulsing, setIsPulsing] = useState(false);

  const price = Number(item.price);
  const discount = item.discount || 0;
  const finalPrice = discount > 0 ? price * (1 - discount / 100) : price;
  const isOutOfStock = item.is_out_of_stock === true;
  const image = item.image_url;

  // Con cualquier opción se abre el detalle; sin opciones se agrega directo
  const hasCustomFields = useMemo(
    () => parseCustomFields(item.custom_fields).length > 0,
    [item.custom_fields],
  );

  const lineas = cartItems.filter((c) => c.menuItemId === item.id);
  const currentQuantity = lineas.reduce((sum, c) => sum + c.quantity, 0);
  const displayQuantity = Math.max(localQuantity, currentQuantity);

  useEffect(() => {
    setLocalQuantity(currentQuantity);
  }, [currentQuantity]);

  useEffect(() => {
    if (!isPulsing) return;
    const timer = setTimeout(() => setIsPulsing(false), 200);
    return () => clearTimeout(timer);
  }, [isPulsing]);

  const openDish = () => navigateWithTable(`/dish/${item.id}`);

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock || isAddingRef.current) return;
    if (hasCustomFields) {
      setIsPulsing(true);
      openDish();
      return;
    }
    isAddingRef.current = true;
    setLocalQuantity((q) => q + 1);
    setIsPulsing(true);
    const agregar = () =>
      addItem({ menuItemId: item.id, quantity: 1, customFields: [], extraPrice: 0, price: finalPrice }).finally(
        () => {
          isAddingRef.current = false;
        },
      );
    if (plusButtonRef.current) flyToCart(plusButtonRef.current, () => void agregar());
    else await agregar();
  };

  const handleRemoveFromCart = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isRemovingRef.current || lineas.length === 0) return;
    // Varias variaciones del mismo platillo: se ajusta en el carrito
    if (lineas.length > 1) {
      navigateWithTable("/cart");
      return;
    }
    isRemovingRef.current = true;
    setLocalQuantity((q) => Math.max(0, q - 1));
    setIsPulsing(true);
    try {
      await setQuantity(lineas[0].cartItemId, lineas[0].quantity - 1);
    } finally {
      isRemovingRef.current = false;
    }
  };

  const contador = (
    <div
      className={`flex shrink-0 items-center h-8 md:h-9 rounded-full border border-stroke/50 text-black transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${displayQuantity > 0 ? "px-3 md:px-4" : "px-2"} ${isPulsing ? "bg-even-grass/50 scale-110" : "bg-surface scale-100"}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className={`flex items-center overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${displayQuantity > 0 ? "max-w-20 opacity-100 mr-1.5 md:mr-2" : "max-w-0 opacity-0 mr-0"}`}
      >
        <Minus
          className={`size-4 md:size-5 shrink-0 transition-transform duration-300 ${displayQuantity > 0 ? "cursor-pointer rotate-0" : "-rotate-90"}`}
          onClick={displayQuantity > 0 ? handleRemoveFromCart : undefined}
        />
        <p
          key={displayQuantity}
          className="ml-1.5 md:ml-2 font-normal text-base md:text-lg min-w-[1ch] text-center animate-qty-pop"
        >
          {displayQuantity || 1}
        </p>
      </div>
      <div ref={plusButtonRef}>
        <Plus
          className={`size-4 md:size-5 transition-transform duration-300 ${displayQuantity > 0 ? "rotate-0" : "rotate-90"} ${isOutOfStock ? "opacity-30 cursor-not-allowed" : "cursor-pointer"}`}
          onClick={handleAddToCart}
        />
      </div>
    </div>
  );

  if (!showImages) {
    return (
      <div
        data-menu-item-id={item.id}
        className="border-b border-tone-300 py-3 md:py-4 cursor-pointer"
        onClick={openDish}
      >
        <div className="flex items-center gap-3 md:gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-base md:text-lg lg:text-xl font-medium text-black leading-tight capitalize line-clamp-1 wrap-break-word">
                {item.name}
              </h3>
              <div className="shrink-0 whitespace-nowrap">
                {discount > 0 && (
                  <span className="text-xs md:text-sm text-black/40 line-through mr-1.5">
                    ${price.toFixed(2)}
                  </span>
                )}
                <span className="text-base md:text-lg lg:text-xl font-medium text-black">
                  ${finalPrice.toFixed(2)}
                </span>
              </div>
            </div>
            {(item.description || discount > 0 || isOutOfStock) && (
              <div className="flex items-center gap-2 mt-0.5 md:mt-1">
                <p className="flex-1 min-w-0 text-sm md:text-base text-black/50 line-clamp-1">
                  {item.description}
                </p>
                {discount > 0 && (
                  <span className="shrink-0 bg-danger-600 text-white text-[11px] md:text-xs font-bold px-2 py-0.5 tracking-wide">
                    {discount}% OFF
                  </span>
                )}
                {isOutOfStock && (
                  <span className="shrink-0 bg-danger-600 text-white text-[11px] md:text-xs font-bold px-2 py-0.5 tracking-wide">
                    {t("outOfStock")}
                  </span>
                )}
              </div>
            )}
          </div>
          {contador}
        </div>
      </div>
    );
  }

  return (
    <div
      data-menu-item-id={item.id}
      className="border-b border-tone-300 py-4 md:py-6 lg:py-7 relative"
      onClick={openDish}
    >
      <div className="flex items-center gap-4 md:gap-5 lg:gap-6">
        <div className="relative shrink-0 cursor-pointer size-36 md:size-40 lg:size-44">
          <div className="size-full bg-tone-300 rounded-xl md:rounded-2xl flex items-center justify-center hover:scale-105 transition-transform duration-200 overflow-hidden">
            {image ? (
              <img src={image} alt="" loading="lazy" className="w-full h-full object-cover rounded-xl md:rounded-2xl" />
            ) : (
              <img
                src="/even/even-asterisk-evergreen.svg"
                alt="Even"
                loading="lazy"
                className="size-18 md:size-20 lg:size-22 object-contain"
              />
            )}
          </div>
          {discount > 0 && (
            <div className="absolute top-0 left-0 rounded-tl-xl md:rounded-tl-2xl overflow-hidden">
              <span className="block bg-danger-600 text-white text-[11px] md:text-xs font-bold px-2 pt-1 pb-0.5 tracking-wide">
                {discount}% OFF
              </span>
            </div>
          )}
          {isOutOfStock && (
            <div className="absolute bottom-0 right-0 rounded-br-xl md:rounded-br-2xl overflow-hidden">
              <span className="block bg-danger-600 text-white text-[12px] md:text-xs font-bold px-2 py-0.5 tracking-wide">
                {t("outOfStock")}
              </span>
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex justify-between">
            <h3 className="text-lg md:text-xl lg:text-2xl font-medium text-black leading-tight capitalize line-clamp-2 wrap-break-word">
              {item.name}
            </h3>
            <div
              className={`flex gap-1.5 md:gap-2 px-3 md:px-4 lg:px-5 py-0.5 md:py-1 h-fit rounded-full border items-center justify-center border-stroke/50 text-black transition-all ${isPulsing ? "bg-even-grass/50" : "bg-surface"}`}
              onClick={(e) => e.stopPropagation()}
            >
              <Minus
                className={`size-4 md:size-5 lg:size-6 ${displayQuantity > 0 ? "cursor-pointer" : "cursor-no-drop"}`}
                onClick={displayQuantity > 0 ? handleRemoveFromCart : undefined}
              />
              <p className="font-normal text-base md:text-lg lg:text-xl">{displayQuantity}</p>
              <div ref={plusButtonRef}>
                <Plus
                  className={`size-4 md:size-5 lg:size-6 ${isOutOfStock ? "opacity-30 cursor-not-allowed" : "cursor-pointer"}`}
                  onClick={handleAddToCart}
                />
              </div>
            </div>
          </div>
          <p className="text-base md:text-lg lg:text-xl line-clamp-3 leading-4 md:leading-5 lg:leading-6 text-black/70 mt-1.5 md:mt-2.5">
            {item.description}
          </p>
          <div className="flex items-center justify-between mt-2 md:mt-3">
            {discount > 0 ? (
              <div className="text-base md:text-lg lg:text-xl text-black flex flex-col">
                <span className="text-black line-through text-xs md:text-sm lg:text-base">
                  ${price.toFixed(2)} MXN
                </span>
                <span className="-translate-y-1">${finalPrice.toFixed(2)} MXN</span>
              </div>
            ) : (
              <span className="text-base md:text-lg lg:text-xl text-black">${price.toFixed(2)} MXN</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(MenuItem);
