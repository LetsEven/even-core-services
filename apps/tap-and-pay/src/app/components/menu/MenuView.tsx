"use client";

import {
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useTranslations } from "next-intl";
import { ReceiptText, Search, ShoppingCart, UserCircle } from "lucide-react";
import MenuCategory from "./MenuCategory";
import AccountSheet, { useAccountSheet } from "@/app/components/AccountSheet";
import ReorderModal, { useReorderables, type TableDish } from "./ReorderModal";
import { useAuth } from "@/app/context/AuthContext";
import { useCart } from "@/app/context/CartContext";
import { useTableNavigation } from "@/app/hooks/useTableNavigation";
import type { Restaurant } from "@/app/types/restaurant";
import type { MenuSection } from "@/app/types/menu";

const TODO = "Todo";

function UserAvatar({
  iconSize = "size-6 md:size-7 lg:size-8",
  textSize = "text-base md:text-lg lg:text-xl",
}: {
  iconSize?: string;
  textSize?: string;
}) {
  const { isAuthenticated, profile } = useAuth();
  const photo = (profile as { photoUrl?: string } | null)?.photoUrl;
  if (isAuthenticated && photo) {
    return <img src={photo} alt="" className="w-full h-full object-cover" />;
  }
  if (isAuthenticated && profile?.firstName) {
    return (
      <span className={`text-warm-800 font-semibold select-none ${textSize}`}>
        {profile.firstName.charAt(0).toUpperCase()}
      </span>
    );
  }
  return <UserCircle className={`text-warm-500 ${iconSize}`} strokeWidth={1.2} />;
}

interface MenuViewProps {
  restaurant: Restaurant;
  menu: MenuSection[];
  tableNumber?: string;
  tableDishes: TableDish[];
}

// Portado de MenuView de Tap Order & Pay: mismo layout (banner, logo, búsqueda,
// píldora de categorías, carrito flotante y barra sticky). Sin Pepper ni reordenar.
export default function MenuView({ restaurant, menu, tableNumber, tableDishes }: MenuViewProps) {
  const t = useTranslations("Ordering");
  const tc = useTranslations("Common");
  const { profile } = useAuth();
  const { totalItems } = useCart();
  const { navigateWithTable, prefetchWithTable } = useTableNavigation();
  // El siguiente paso se precarga para que abra al instante
  useEffect(() => {
    prefetchWithTable("/cart");
  }, [prefetchWithTable]);
  const showImages = restaurant.menu_show_images !== false;
  const [showReorder, setShowReorder] = useState(false);
  const account = useAccountSheet();
  const reorderables = useReorderables(tableDishes, menu);

  const [filter, setFilter] = useState(TODO);
  const [activeCat, setActiveCat] = useState(TODO);
  const [searchQuery, setSearchQuery] = useState("");
  const [, startTransition] = useTransition();
  const filterBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number; animate: boolean } | null>(null);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const stickyTriggerRef = useRef<HTMLDivElement>(null);

  const selectCategory = (cat: string) => {
    setActiveCat(cat);
    filterBtnRefs.current[cat]?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    startTransition(() => setFilter(cat));
  };

  useEffect(() => {
    const trigger = stickyTriggerRef.current;
    if (!trigger) return;
    const observer = new IntersectionObserver(([entry]) => setShowStickyBar(!entry.isIntersecting), {
      threshold: 0,
    });
    observer.observe(trigger);
    return () => observer.disconnect();
  }, []);

  const categorias = useMemo(
    () => [TODO, ...[...menu].sort((a, b) => a.display_order - b.display_order).map((s) => s.name).filter(Boolean)],
    [menu],
  );

  useLayoutEffect(() => {
    const btn = filterBtnRefs.current[activeCat];
    if (!btn) return;
    const measure = () =>
      setPill((prev) => ({ left: btn.offsetLeft, width: btn.offsetWidth, animate: prev !== null }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(btn);
    return () => observer.disconnect();
  }, [activeCat, categorias]);

  const deferredFilter = useDeferredValue(filter);
  const deferredSearch = useDeferredValue(searchQuery);

  const filteredMenu = useMemo(() => {
    let filtered = menu;
    if (deferredFilter !== TODO) filtered = filtered.filter((s) => s.name === deferredFilter);
    if (deferredSearch.trim()) {
      const query = deferredSearch.toLowerCase().trim();
      filtered = filtered
        .map((s) => ({
          ...s,
          items: s.items.filter(
            (i) => i.name.toLowerCase().includes(query) || i.description?.toLowerCase().includes(query),
          ),
        }))
        .filter((s) => s.items.length > 0);
    }
    return [...filtered].sort((a, b) => a.display_order - b.display_order);
  }, [menu, deferredFilter, deferredSearch]);

  return (
    <div className="min-h-screen bg-white relative">
      {restaurant.banner_url ? (
        <img
          src={restaurant.banner_url}
          alt=""
          fetchPriority="high"
          className="absolute top-0 left-0 w-full h-57.5 md:h-96 lg:h-112 object-cover banner-mobile z-0"
        />
      ) : (
        <div className="absolute top-0 left-0 w-full h-57.5 md:h-96 lg:h-112 bg-even-evergreen banner-mobile z-0" />
      )}

      <header className="container mx-auto px-5 md:px-8 lg:px-10 pt-5 md:pt-7 lg:pt-9 relative z-10">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigateWithTable("/order")}
            className="relative h-10 md:h-12 lg:h-14 px-4 md:px-5 bg-white border border-tone-300 rounded-full flex items-center justify-center text-black text-sm md:text-base lg:text-lg font-medium hover:bg-tone-200 active:scale-95 transition-transform duration-200"
          >
            {t("viewBillCta")}
            {tableDishes.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-even-grass text-even-evergreen rounded-full size-5 flex items-center justify-center text-xs font-normal">
                {tableDishes.length}
              </span>
            )}
          </button>
          <button
            type="button"
            id="cart-icon"
            aria-label={t("myCart")}
            onClick={() => navigateWithTable("/cart")}
            className="relative size-10 md:size-12 lg:size-14 bg-white border border-tone-300 rounded-full flex items-center justify-center hover:bg-tone-200 active:scale-95 transition-transform duration-200"
          >
            <ShoppingCart className="text-black size-5 md:size-6 lg:size-7" strokeWidth={1.5} />
            {totalItems > 0 && (
              <span
                id="cart-badge"
                className="absolute -top-1 -right-1 bg-even-grass text-even-evergreen rounded-full min-w-5 h-5 px-1 flex items-center justify-center text-xs"
              >
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="mt-36 md:mt-64 lg:mt-80 relative z-10">
        <div className="bg-white rounded-t-4xl flex flex-col items-center px-6 md:px-8 lg:px-10">
          <div ref={stickyTriggerRef} className="absolute top-0 h-px w-px pointer-events-none" />

          <div className="mt-6 md:mt-8 flex items-start justify-between w-full">
            <button
              type="button"
              onClick={account.open}
              className="bg-white rounded-full shadow-sm hover:bg-tone-50 transition-all active:scale-95 size-9 md:size-10 lg:size-12 overflow-hidden flex items-center justify-center"
            >
              <UserAvatar />
            </button>
          </div>

          <div className="mb-4 md:mb-6 flex flex-col items-center">
            <div className="size-28 md:size-36 lg:size-40 rounded-full bg-even-evergreen overflow-hidden border border-tone-400 shadow-sm">
              {restaurant.logo_url && (
                <img src={restaurant.logo_url} alt={restaurant.name} className="w-full h-full object-cover" />
              )}
            </div>
            <h1 className="text-black text-3xl md:text-4xl lg:text-5xl font-medium mt-3 md:mt-5 text-center">
              {t("welcome", { name: profile?.firstName ? ` ${profile.firstName}` : "" })}
            </h1>
            <h3 className="mt-1 mb-3 text-black/70 text-xl md:text-2xl lg:text-3xl">
              {tc("tableLabel", { table: tableNumber ?? "" })}
            </h3>

            {reorderables.length > 0 && (
              <button
                type="button"
                onClick={() => setShowReorder(true)}
                className="bg-surface border border-stroke rounded-full px-3 md:px-4 lg:px-5 py-1 md:py-1.5 text-sm md:text-lg lg:text-xl font-medium text-black w-fit active:scale-90 transition-all"
              >
                {t("reorderCta")}
              </button>
            )}
          </div>

          <div className="w-full">
            <div className="flex items-center justify-center border-b border-black">
              <Search className="text-black size-5 md:size-6 lg:size-7" strokeWidth={1} />
              <input
                type="text"
                placeholder={t("searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-black text-base md:text-lg lg:text-xl px-3 md:px-4 py-2 md:py-3 focus:outline-none"
              />
            </div>
          </div>

          <div className="relative flex gap-2 md:gap-3 mt-3 md:mt-5 mb-3 md:mb-5 w-full overflow-x-auto scrollbar-hide">
            {pill && (
              <span
                aria-hidden
                className={`absolute top-0 bottom-0 rounded-full bg-black ${pill.animate ? "transition-[left,width] duration-300 ease-[cubic-bezier(0.34,1.3,0.64,1)]" : ""}`}
                style={{ left: pill.left, width: pill.width }}
              />
            )}
            {categorias.map((cat) => (
              <button
                key={cat}
                type="button"
                ref={(el) => {
                  filterBtnRefs.current[cat] = el;
                }}
                onClick={() => selectCategory(cat)}
                className={`relative px-3 md:px-5 lg:px-6 py-1 md:py-2 text-sm md:text-base lg:text-lg rounded-full whitespace-nowrap shrink-0 transition-colors duration-300 ${
                  activeCat === cat ? "text-white" : "text-tone-500 hover:bg-tone-100"
                }`}
              >
                {cat === TODO ? t("allCategories") : cat}
              </button>
            ))}
          </div>

          {filteredMenu.length > 0 ? (
            filteredMenu.map((section) => (
              <MenuCategory
                key={section.id}
                section={section}
                showSectionName={deferredFilter === TODO}
                showImages={showImages}
              />
            ))
          ) : (
            <div className="text-center py-10 md:py-16">
              <p className="text-tone-500 text-base md:text-lg lg:text-xl">
                {searchQuery.trim() ? t("noResultsFor", { query: searchQuery }) : t("emptyMenu")}
              </p>
            </div>
          )}
          <div className="h-28" />
        </div>
      </main>

      {totalItems > 0 && (
        <div className="fixed bottom-6 md:bottom-8 lg:bottom-10 left-0 right-0 z-50 flex justify-center pointer-events-none">
          <button
            type="button"
            onClick={() => navigateWithTable("/cart")}
            className="pointer-events-auto bg-even-grass text-even-evergreen rounded-full px-6 md:px-8 lg:px-10 py-4 md:py-5 lg:py-6 shadow-lg flex items-center gap-3 md:gap-4 cursor-pointer transition-all hover:scale-105 animate-bounce-in active:scale-90"
          >
            <ShoppingCart className="size-5 md:size-6 lg:size-7" />
            <span className="text-base md:text-lg lg:text-xl font-medium">
              {t("viewCart", { count: totalItems })}
            </span>
          </button>
        </div>
      )}

      <div
        className="fixed top-0 inset-x-0 z-40 flex justify-center px-4 pt-4 pb-3"
        style={{
          opacity: showStickyBar ? 1 : 0,
          transition: "opacity 120ms ease",
          pointerEvents: showStickyBar ? "auto" : "none",
        }}
      >
        <div
          className="flex items-center gap-4 md:gap-5 rounded-full px-6 md:px-7 py-3 md:py-3.5 shadow-lg border border-white/40"
          style={{
            background: "rgba(255, 255, 255, 0.82)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
          }}
        >
          <div className="relative">
            <button
              type="button"
              aria-label={t("viewBillCta")}
              onClick={() => navigateWithTable("/order")}
              className="size-11 md:size-12 rounded-full flex items-center justify-center bg-white/60 border border-tone-200 hover:bg-white transition-colors active:scale-95"
            >
              <ReceiptText className="size-5 md:size-6 text-warm-700" strokeWidth={1.5} />
            </button>
            {tableDishes.length > 0 && (
              <div className="absolute -top-1 -right-1 bg-even-grass text-even-evergreen rounded-full size-5 flex items-center justify-center text-xs font-normal">
                {tableDishes.length}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={account.open}
            className="size-11 md:size-12 rounded-full overflow-hidden flex items-center justify-center bg-white/60 border border-tone-200 hover:bg-white transition-colors active:scale-95"
          >
            <UserAvatar iconSize="size-6 md:size-7" textSize="text-base md:text-lg" />
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => navigateWithTable("/cart")}
              className="size-11 md:size-12 rounded-full flex items-center justify-center bg-white/60 border border-tone-200 hover:bg-white transition-colors active:scale-95"
            >
              <ShoppingCart className="size-5 md:size-6 text-warm-700" strokeWidth={1.5} />
            </button>
            {totalItems > 0 && (
              <div className="absolute -top-1 -right-1 bg-even-grass text-even-evergreen rounded-full size-5 flex items-center justify-center text-xs font-normal">
                {totalItems}
              </div>
            )}
          </div>
        </div>
      </div>
      {account.isOpen && <AccountSheet initialTab={account.tab} onClose={account.close} />}
      <ReorderModal
        isOpen={showReorder}
        onClose={() => setShowReorder(false)}
        dishes={tableDishes}
        menu={menu}
        showImages={showImages}
        tableNumber={tableNumber}
      />
    </div>
  );
}
