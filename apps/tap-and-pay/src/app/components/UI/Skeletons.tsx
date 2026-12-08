import type { ReactNode } from "react";
import type { Restaurant } from "@/app/types/restaurant";

// Skeletons con la forma real de cada pantalla (mismo gris pulsante que tip-selection).

const Barra = ({ className }: { className: string }) => (
  <div className={`bg-tone-200 rounded-full ${className}`} />
);

// Banner y logo reales si el restaurante ya está en memoria (p. ej. viniendo de /order)
export function MenuSkeleton({ restaurant }: { restaurant?: Restaurant | null }) {
  const showImages = restaurant?.menu_show_images !== false;
  return (
    <div className="min-h-screen bg-white relative">
      {restaurant?.banner_url ? (
        <img
          src={restaurant.banner_url}
          alt=""
          className="absolute top-0 left-0 w-full h-57.5 md:h-96 lg:h-112 object-cover banner-mobile z-0"
        />
      ) : (
        <div className="absolute top-0 left-0 w-full h-57.5 md:h-96 lg:h-112 bg-even-evergreen banner-mobile z-0" />
      )}

      <div className="container mx-auto px-5 md:px-8 lg:px-10 pt-5 md:pt-7 lg:pt-9 relative z-10 flex items-center justify-between">
        <div className="h-10 md:h-12 lg:h-14 w-30 md:w-36 bg-white border border-tone-300 rounded-full" />
        <div className="size-10 md:size-12 lg:size-14 bg-white border border-tone-300 rounded-full" />
      </div>

      <main className="mt-36 md:mt-64 lg:mt-80 relative z-10">
        <div className="bg-white rounded-t-4xl flex flex-col items-center px-6 md:px-8 lg:px-10 pb-10">
          <div className="mt-6 md:mt-8 w-full">
            <div className="size-9 md:size-10 lg:size-12 rounded-full bg-tone-200 animate-pulse" />
          </div>
          <div className="mb-4 md:mb-6 flex flex-col items-center">
            <div className="size-28 md:size-36 lg:size-40 rounded-full bg-even-evergreen overflow-hidden border border-tone-400 shadow-sm">
              {restaurant?.logo_url && (
                <img src={restaurant.logo_url} alt="" className="w-full h-full object-cover" />
              )}
            </div>
            <Barra className="h-8 w-48 mt-4 md:mt-6 animate-pulse" />
            <Barra className="h-5 w-24 mt-3 mb-4 animate-pulse" />
          </div>
          <div className="w-full animate-pulse">
            <div className="h-10 md:h-13 border-b border-tone-300" />
            <div className="flex gap-2 md:gap-3 mt-3 md:mt-5 mb-3 md:mb-5 overflow-hidden">
              {["w-16", "w-24", "w-20", "w-24"].map((w, i) => (
                <Barra key={i} className={`h-7 md:h-10 ${w} shrink-0`} />
              ))}
            </div>
            <Barra className="h-6 w-36" />
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-x-6 md:gap-x-8 lg:gap-x-10">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`border-b border-tone-200 flex items-center gap-4 md:gap-5 ${showImages ? "py-4 md:py-6" : "py-3 md:py-4"}`}
                >
                  {showImages && (
                    <div className="shrink-0 size-36 md:size-40 lg:size-44 rounded-xl md:rounded-2xl bg-tone-200" />
                  )}
                  <div className="flex-1 flex flex-col gap-2">
                    <Barra className="h-5 w-3/4" />
                    <Barra className="h-4 w-1/2" />
                    {showImages && <Barra className="h-5 w-16 mt-2" />}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

// Encabezado verde y hoja blanca: la base de carrito y selección de tarjeta
function SheetSkeleton({
  header,
  withTable = false,
  children,
}: {
  header: ReactNode;
  withTable?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-even-evergreen flex flex-col">
      {header}
      <div className="px-4 md:px-6 lg:px-8 w-full flex-1 flex flex-col">
        <div className="translate-y-7 z-0 py-6 md:py-8 lg:py-10 px-8 md:px-10 lg:px-12 animate-pulse">
          {withTable && <div className="h-6 md:h-7 w-20 bg-white/20 rounded-full" />}
          <div className="h-8 md:h-9 w-3/4 bg-white/20 rounded-full mt-2 md:mt-3 mb-6 md:mb-8" />
        </div>
        <div className="bg-white rounded-t-4xl flex-1 z-10 px-6 md:px-8 lg:px-10">{children}</div>
      </div>
    </div>
  );
}

export function CartSkeleton({ header, showImages = true }: { header: ReactNode; showImages?: boolean }) {
  return (
    <SheetSkeleton header={header} withTable>
      <Barra className="h-8 w-28 mx-auto mt-6 md:mt-8 animate-pulse" />
      <BillSkeleton showImages={showImages} />
    </SheetSkeleton>
  );
}

export function CardSelectionSkeleton({ header }: { header: ReactNode }) {
  return (
    <SheetSkeleton header={header}>
      <div className="py-8 flex flex-col gap-4 animate-pulse">
        {["w-20", "w-24"].map((w, i) => (
          <div key={i} className="flex justify-between">
            <Barra className="h-5 w-32" />
            <Barra className={`h-5 ${w}`} />
          </div>
        ))}
        <Barra className="h-5 w-40 mt-4" />
        {[0, 1].map((i) => (
          <div key={i} className="h-12 w-full rounded-full bg-tone-100" />
        ))}
      </div>
    </SheetSkeleton>
  );
}

export function DishSkeleton({ showImages = true }: { showImages?: boolean }) {
  return (
    <div className="min-h-dvh bg-white relative">
      {showImages && <div className="absolute top-0 left-0 w-full h-96 md:h-112 lg:h-128 bg-tone-300" />}
      <div className="container mx-auto px-5 md:px-8 lg:px-10 pt-5 md:pt-7 lg:pt-9 relative z-10">
        <div className="size-10 md:size-12 lg:size-14 rounded-full bg-white/85 shadow-sm" />
      </div>
      <main className={`${showImages ? "mt-64 md:mt-80 lg:mt-96" : "mt-2 md:mt-4"} relative z-10`}>
        <div className="bg-white rounded-t-4xl flex flex-col gap-3 px-6 md:px-8 pt-8 pb-10 [&>*]:animate-pulse">
          <Barra className="h-9 w-2/3" />
          <Barra className="h-5 w-full" />
          <Barra className="h-5 w-4/5" />
          <Barra className="h-7 w-24 mt-2" />
          {[0, 1].map((i) => (
            <div key={i} className="mt-6 flex flex-col gap-3">
              <Barra className="h-6 w-40" />
              <div className="h-12 rounded-xl bg-tone-100" />
              <div className="h-12 rounded-xl bg-tone-100" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

export function BillSkeleton({ showImages = true }: { showImages?: boolean }) {
  return (
    <div className="pt-6 animate-pulse" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="py-3 flex items-center justify-between gap-3 border-b border-tone-100">
          <div className="flex items-center gap-3 flex-1">
            {showImages && <div className="shrink-0 size-16 rounded-sm bg-tone-200" />}
            <div className="flex-1 flex flex-col gap-2">
              <Barra className="h-5 w-3/4" />
              <Barra className="h-4 w-1/3" />
            </div>
          </div>
          <div className="flex gap-8">
            <Barra className="h-5 w-4" />
            <Barra className="h-5 w-14" />
          </div>
        </div>
      ))}
    </div>
  );
}
