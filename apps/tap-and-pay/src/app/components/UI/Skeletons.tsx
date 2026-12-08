// Skeletons con la forma real de cada pantalla (mismo gris pulsante que tip-selection).

const Barra = ({ className }: { className: string }) => (
  <div className={`bg-tone-200 rounded-full ${className}`} />
);

export function MenuSkeleton({ showImages = true }: { showImages?: boolean }) {
  return (
    <div className="min-h-dvh bg-even-evergreen">
      <main className="mt-36 md:mt-64 lg:mt-80">
        <div className="bg-white rounded-t-4xl flex flex-col items-center px-6 md:px-8 lg:px-10 pb-10 animate-pulse">
          <div className="mt-6 md:mt-8 size-28 md:size-36 rounded-full bg-tone-200" />
          <Barra className="h-8 w-48 mt-4" />
          <Barra className="h-5 w-32 mt-3" />
          <div className="w-full h-10 border-b border-tone-200 mt-6" />
          <div className="flex gap-2 w-full mt-4 mb-4">
            {["w-20", "w-24", "w-16", "w-20"].map((w, i) => (
              <Barra key={i} className={`h-8 ${w} shrink-0`} />
            ))}
          </div>
          <Barra className="h-6 w-36 self-start mt-2" />
          <div className="w-full">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="border-b border-tone-100 py-4 flex items-center gap-4">
                {showImages && <div className="shrink-0 size-36 rounded-md bg-tone-200" />}
                <div className="flex-1 flex flex-col gap-2">
                  <Barra className="h-5 w-3/4" />
                  <Barra className="h-4 w-1/2" />
                  <Barra className="h-5 w-16 mt-2" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

export function DishSkeleton({ showImages = true }: { showImages?: boolean }) {
  return (
    <div className="min-h-dvh bg-white relative animate-pulse">
      {showImages && <div className="absolute top-0 left-0 w-full h-96 md:h-112 bg-tone-200" />}
      <main className={`${showImages ? "mt-64 md:mt-80" : "mt-16"} relative z-10`}>
        <div className="bg-white rounded-t-4xl flex flex-col gap-3 px-6 md:px-8 pt-8 pb-10">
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
