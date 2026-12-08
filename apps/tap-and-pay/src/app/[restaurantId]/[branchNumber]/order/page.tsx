"use client";

import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import {
  UserCircle,
  Check,
  CheckCheck,
  Clock,
  Loader2,
  Plus,
  ReceiptText,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/app/context/AuthContext";
import { useGuest } from "@/app/context/GuestContext";
import { useTable } from "@/app/context/TableContext";
import { useTableNavigation } from "@/app/hooks/useTableNavigation";
import { useRestaurant } from "@/app/context/RestaurantContext";
import MenuHeader from "@/app/components/headers/MenuHeader";
import { useSearchParams, useParams } from "next/navigation";
import { orderService, type POSStatus } from "@/app/services/order.service";
import { ItemCustomizations } from "@even/ui/diner";
import { useCartOrdersConEstado } from "@/app/hooks/useCartOrders";
import { platillosConPedidos } from "@/app/utils/cartOrderDishes";
import type { DishOrder } from "@/app/types/order";

// Platillo pagado; los de pedidos del carrito traen quién pagó
type PaidDish = DishOrder & {
  cartOrder?: { paidBy: string | null };
};
import { canOrder, cuentaAbierta } from "@/app/hooks/useOrderingAccess";
import { lockScroll, unlockScroll } from "@/app/utils/scrollLock";
import { BillSkeleton } from "@/app/components/UI/Skeletons";
import { cartOrderService } from "@/app/services/cartOrder.service";
import { avatarColor } from "@/app/utils/avatarColor";

const QtyBadge = ({ qty, className = "" }: { qty: number; className?: string }) => (
  <span
    className={`min-w-5 h-5 px-[5px] rounded-[10px] bg-even-evergreen text-even-grass text-[11px] font-medium flex items-center justify-center ${className}`}
  >
    ×{qty}
  </span>
);

// Foto del platillo con la cantidad en la esquina
function FotoPlatillo({ dish, apagada = false }: { dish: DishOrder; apagada?: boolean }) {
  return (
    <div className={`relative shrink-0 ${apagada ? "opacity-55" : ""}`}>
      <div className="size-16 md:size-20 lg:size-24 bg-tone-300 rounded-sm md:rounded-md flex items-center justify-center">
        {dish.images?.[0] ? (
          <img
            src={dish.images[0]}
            alt={dish.item}
            className="w-full h-full object-cover rounded-sm md:rounded-md"
          />
        ) : (
          <img
            src="/even/even-asterisk-evergreen.svg"
            alt=""
            className="size-10 md:size-12 lg:size-14 object-contain"
          />
        )}
      </div>
      {dish.quantity > 1 && (
        <QtyBadge
          qty={dish.quantity}
          className="absolute -right-1.5 -bottom-1.5 border-2 border-white"
        />
      )}
    </div>
  );
}

const AuthView = lazy(() => import("@/app/components/AuthView"));
const DashboardView = lazy(() => import("@/app/components/DashboardView"));

type DashboardTab = "profile" | "cards" | "history" | "support";

// Botón de cuenta del header: foto o inicial con sesión, ícono sin ella.
function AccountButton({
  isAuthenticated,
  profile,
  onClick,
}: {
  isAuthenticated: boolean;
  profile: { photoUrl?: string; firstName?: string } | null;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Cuenta"
      className="size-10 md:size-12 lg:size-14 bg-white border border-tone-300 rounded-full flex items-center justify-center overflow-hidden cursor-pointer active:scale-95 transition-transform duration-200"
    >
      {isAuthenticated && profile?.photoUrl ? (
        <img
          src={profile.photoUrl}
          alt=""
          className="w-full h-full object-cover"
        />
      ) : isAuthenticated && profile?.firstName ? (
        <span className="text-even-evergreen font-semibold text-base md:text-lg lg:text-xl select-none">
          {profile.firstName.charAt(0).toUpperCase()}
        </span>
      ) : (
        <UserCircle
          className="text-warm-500 size-6 md:size-7 lg:size-8"
          strokeWidth={1.2}
        />
      )}
    </button>
  );
}

// Perfil completo = tiene nombre Y fecha de nacimiento (igual que en
// pick-and-go/auth-selection). Si falta el nombre, addActiveUser terminaría
// registrando al usuario con el placeholder "Usuario" sin darle chance de
// completar su perfil real.
const isProfileComplete = (
  p?: {
    firstName?: string;
    birthDate?: string;
  } | null,
) => !!p?.firstName && !!p?.birthDate;

type PosIssue = "offline" | "turno_closed" | null;

function EmptyBill({
  onRefresh,
  posIssue,
}: {
  onRefresh: () => void;
  posIssue: PosIssue;
}) {
  const t = useTranslations("OrderPage");
  const Icon =
    posIssue === "offline"
      ? WifiOff
      : posIssue === "turno_closed"
        ? Clock
        : ReceiptText;
  const title =
    posIssue === "offline"
      ? t("posOfflineTitle")
      : posIssue === "turno_closed"
        ? t("turnoClosedTitle")
        : t("emptyBillTitle");

  return (
    <div className="flex flex-col items-center text-center pt-12 md:pt-16 pb-8">
      <div className="relative mb-6">
        {!posIssue && (
          <span className="absolute inset-0 rounded-full bg-even-grass/30 animate-ping" />
        )}
        <div
          className={`relative size-20 md:size-24 rounded-full flex items-center justify-center ${
            posIssue ? "bg-hue-amber-100" : "bg-even-grass/20"
          }`}
        >
          <Icon
            className={`size-10 md:size-12 ${
              posIssue ? "text-hue-amber-700" : "text-even-evergreen"
            }`}
          />
        </div>
      </div>
      <h3 className="text-2xl md:text-3xl font-medium text-even-evergreen">
        {title}
      </h3>
      {!posIssue && (
        <p className="mt-2 text-tone-500 text-base md:text-lg">
          {t("emptyBillMessage")}
        </p>
      )}
      <button
        onClick={onRefresh}
        className="mt-8 flex items-center gap-2 bg-even-grass hover:bg-even-grass/80 text-even-evergreen px-6 md:px-8 py-2 md:py-3 rounded-full transition-colors text-base md:text-lg cursor-pointer"
      >
        <RefreshCw className="size-4 md:size-5" />
        {t("refreshCta")}
      </button>
    </div>
  );
}

export default function OrderPage() {
  const t = useTranslations("OrderPage");
  const tc = useTranslations("Common");
  const tOrdering = useTranslations("Ordering");
  const searchParams = useSearchParams();
  const params = useParams();
  const { state, setTableNumber, loadTableData, loadActiveUsers } = useTable();
  const { navigateWithTable, prefetchWithTable } = useTableNavigation();
  const {
    isAuthenticated,
    isLoading: authLoading,
    user,
    profile,
    logout,
  } = useAuth();

  // Modal de cuenta (login o dashboard), igual que en MenuView de los demás servicios.
  const [showAccount, setShowAccount] = useState(false);
  const [isAccountClosing, setIsAccountClosing] = useState(false);
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>("profile");

  const closeAccount = () => {
    setIsAccountClosing(true);
    setTimeout(() => {
      setShowAccount(false);
      setIsAccountClosing(false);
      setDashboardTab("profile");
    }, 380);
  };

  // Cerrar con animación antes de limpiar la sesión, sin flash de AuthView.
  const handleAccountLogout = () => {
    setIsAccountClosing(true);
    setTimeout(() => {
      setShowAccount(false);
      setIsAccountClosing(false);
      logout();
    }, 380);
  };

  // Regreso de "agregar tarjeta" (?dashboard=cards): abre la pestaña de tarjetas.
  useEffect(() => {
    const url = new URL(window.location.href);
    const dashboard = url.searchParams.get("dashboard");
    // "cards": regreso de agregar tarjeta; "profile": avatar del menú
    if (dashboard === "cards" || dashboard === "profile") {
      setDashboardTab(dashboard);
      setShowAccount(true);
      url.searchParams.delete("dashboard");
      window.history.replaceState({}, "", url);
    }
  }, []);

  useEffect(() => {
    if (!showAccount) return;
    lockScroll();
    return unlockScroll;
  }, [showAccount]);
  const { guestId } = useGuest();
  const { restaurant, setParams } = useRestaurant();
  const showImages = !!restaurant && restaurant.menu_show_images !== false;
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [hasLoadedInitialData, setHasLoadedInitialData] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Establecer restaurantId y branchNumber desde los path params
  useEffect(() => {
    const restaurantId = params?.restaurantId as string;
    const branchNumber = params?.branchNumber as string;

    if (restaurantId && branchNumber) {
      setParams({
        restaurantId,
        branchNumber,
      });
    }
  }, [params, setParams]);

  // Establecer el número de mesa desde los query params
  useEffect(() => {
    const tableParam = searchParams.get("table");
    if (tableParam && tableParam !== state.tableNumber) {
      setTableNumber(tableParam);
    }
  }, [searchParams, setTableNumber]);

  const handleRefresh = async () => {
    // El spinner arranca al click, no hasta que termina el sync con el POS
    setIsRefreshing(true);
    try {
      if (state.order?.order_id) {
        try {
          await orderService.syncOrderFromPOS(state.order.order_id);
        } catch {
          // Sync failed (e.g. no POS agent), still reload local data
        }
      } else {
        await checkPOS();
      }
      await loadTableData();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCheckOut = async () => {
    setIsProcessingPayment(true);
    try {
      if (!authLoading && isAuthenticated && user) {
        // Usuario autenticado: verificar si ya está en active_users
        if (state.order?.order_id) {
          const activeUsersResponse = await orderService.getActiveUsers(
            state.order.order_id,
          );

          if (activeUsersResponse.success && activeUsersResponse.data) {
            const existingUser = activeUsersResponse.data.find(
              (u: any) => u.user_id === user.id,
            );

            if (existingUser) {
              // Usuario ya está registrado - ir directo a payment-options

              navigateWithTable("/payment-options");
              return;
            }
          }

          // Usuario no está en active_users - agregarlo. Antes de hacerlo,
          // nos aseguramos de que el perfil esté completo: si no, registrarlo
          // ahora grabaría el placeholder "Usuario" sin darle chance de
          // poner su nombre real, así que lo mandamos a completar su perfil
          // primero (auth-selection ya maneja usuarios autenticados con
          // perfil incompleto).
          if (!isProfileComplete(profile)) {
            navigateWithTable("/auth-selection");
            return;
          }

          const userName =
            profile?.firstName && profile?.lastName
              ? `${profile.firstName} ${profile.lastName}`
              : profile?.firstName || "Usuario";

          await orderService.addActiveUser(
            state.order.order_id,
            user.id,
            null, // guestId es null para usuarios autenticados
            userName,
          );

          // Recargar solo activeUsers (más rápido que loadTableData completo)
          await loadActiveUsers();
        }
        navigateWithTable("/payment-options");
      } else {
        // Invitado: verificar si ya está en active_users
        // Obtener guest_id del contexto o de localStorage
        let currentGuestId = guestId;
        if (!currentGuestId) {
          currentGuestId = localStorage.getItem("even-guest-id");
        }

        if (state.order?.order_id && currentGuestId) {
          // Verificar si el guest_id ya está en active_users
          const activeUsersResponse = await orderService.getActiveUsers(
            state.order.order_id,
          );

          if (activeUsersResponse.success && activeUsersResponse.data) {
            const existingGuest = activeUsersResponse.data.find(
              (u: any) => u.guest_id === currentGuestId,
            );

            if (existingGuest) {
              // El invitado ya está registrado - ir directo a payment-options
              navigateWithTable("/payment-options");
              return;
            }
          }
        }

        // Invitado no registrado: redirigir a auth-selection (donde puede loggearse o poner su nombre)
        navigateWithTable("/auth-selection");
      }
    } catch (error) {
      console.error("Error adding active user:", error);
      // Continuar con la navegación aunque falle
      if (!authLoading && isAuthenticated) {
        navigateWithTable("/payment-options");
      } else {
        navigateWithTable("/auth-selection");
      }
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // Filtrar platillos pagados y no pagados
  const unpaidDishes = Array.isArray(state.dishOrders)
    ? state.dishOrders.filter((dish) => dish.payment_status === "not_paid")
    : [];
  // Pedidos del carrito (toda la mesa): ya van pagados, salen en la cuenta como pagados
  const { pedidos: cartOrders, cargados: cartOrdersCargados } =
    useCartOrdersConEstado(
      state.order?.order_id,
      !!restaurant?.tap_pay_ordering_enabled,
    );
  const { dishes: dishesConPedidos, totalAparte: cartOrdersTotal } =
    platillosConPedidos(
      Array.isArray(state.dishOrders) ? state.dishOrders : [],
      cartOrders,
    );
  const paidDishes: PaidDish[] = dishesConPedidos.filter(
    (dish) => dish.payment_status === "paid",
  );

  // Calcular totales usando la orden
  // Cubierta solo por pedidos de "+ Pedir": el folio sigue abierto, no es "Mesa pagada"
  const soloPedidosAbierta =
    cuentaAbierta(state.order) &&
    cartOrders.some((p) => p.pos_sync_status && p.pos_sync_status !== "not_applicable");
  const totalAmount = (state.order?.total_amount || 0) + cartOrdersTotal;
  const remainingAmount = state.order?.remaining_amount || 0;
  const totalItems = state.dishOrders?.length || 0;


  const [posStatus, setPosStatus] = useState<POSStatus | null>(null);
  const [initialLoadDone, setInitialLoadDone] = useState(false);

  const checkPOS = useCallback(
    () =>
      orderService
        .getPOSStatus(
          params?.restaurantId as string,
          params?.branchNumber as string,
        )
        .then(setPosStatus)
        .catch(() => setPosStatus(null)),
    [params?.restaurantId, params?.branchNumber],
  );

  // Carga inicial: orden y estado del POS juntos, para no parpadear entre estados
  useEffect(() => {
    if (state.tableNumber && !hasLoadedInitialData) {
      setHasLoadedInitialData(true);
      Promise.all([loadTableData(), checkPOS()]).finally(() =>
        setInitialLoadDone(true),
      );
    }
  }, [state.tableNumber]);

  // La cuenta ya existía en Even: traer lo que se agregó en el POS desde entonces
  const [syncedOrderId, setSyncedOrderId] = useState<string | null>(null);
  useEffect(() => {
    const orderId = state.order?.order_id;
    if (!initialLoadDone || !orderId || syncedOrderId === orderId) return;
    setSyncedOrderId(orderId);
    orderService
      .syncOrderFromPOS(orderId)
      .then(() => loadTableData())
      .catch(() => {
        // Sin agente: se queda la cuenta local; el backend vuelve a revisar al cobrar
      });
  }, [initialLoadDone, state.order?.order_id, syncedOrderId, loadTableData]);

  // Sin cuenta todavía: revisar en silencio cada 20s mientras la pantalla esté visible
  const waitingForBill = initialLoadDone && !state.isLoading && !state.order;
  useEffect(() => {
    if (!waitingForBill || !state.tableNumber) return;
    const interval = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      checkPOS();
      const res = await orderService.getOrOpenActiveOrderByTable(
        params?.restaurantId as string,
        params?.branchNumber as string,
        state.tableNumber!,
      );
      if (res.success && res.data) loadTableData();
    }, 20000);
    return () => clearInterval(interval);
  }, [waitingForBill, checkPOS, loadTableData, state.tableNumber, params]);

  // Cuenta + pedidos del carrito juntos: la pantalla se pinta una sola vez
  const listo = initialLoadDone && !!restaurant && cartOrdersCargados;
  // La mesa viene en la URL: se muestra desde el primer render
  const mesa = state.tableNumber || searchParams.get("table") || "";

  // Si la mesa puede pedir, el menú ya está listo al tocar "+ Pedir"
  const puedePedir = canOrder(restaurant, state.order);
  useEffect(() => {
    if (!puedePedir) return;
    prefetchWithTable("/menu");
    cartOrderService
      .getMenu(Number(params?.restaurantId), Number(params?.branchNumber))
      .catch(() => {});
  }, [puedePedir, params?.restaurantId, params?.branchNumber, prefetchWithTable]);

  // Sólo aplica a POS con agente local (Soft Restaurant)
  const posIssue: PosIssue =
    posStatus?.hasIntegration && posStatus.requiresAgent
      ? !posStatus.isAgentConnected
        ? "offline"
        : posStatus.isTurnoOpen === false
          ? "turno_closed"
          : null
      : null;

  return (
    <div className="min-h-dvh bg-even-evergreen flex flex-col">
      <MenuHeader
        restaurant={restaurant || undefined}
        tableNumber={mesa}
        showBackButton={false}
        leftSlot={
          <AccountButton
            isAuthenticated={isAuthenticated}
            profile={profile}
            onClick={() => setShowAccount(true)}
          />
        }
      />

      {showAccount && (
        <div>
          <div
            className="fixed inset-0 z-1000 bg-black/30 backdrop-blur-sm"
            style={{
              animation: isAccountClosing
                ? "accountFadeOut 0.38s cubic-bezier(0.32, 0.72, 0, 1) forwards"
                : "accountFadeIn 0.38s cubic-bezier(0.32, 0.72, 0, 1)",
            }}
            onClick={closeAccount}
          />
          <div
            className="fixed inset-x-0 z-1000 flex flex-col rounded-t-3xl shadow-2xl border-t border-white/20"
            style={{
              top: "5%",
              bottom: 0,
              paddingBottom: "env(safe-area-inset-bottom)",
              background: "rgba(255, 255, 255, 0.82)",
              backdropFilter: "blur(24px)",
              WebkitBackdropFilter: "blur(24px)",
              animation: isAccountClosing
                ? "accountSlideDown 0.38s cubic-bezier(0.32, 0.72, 0, 1) forwards"
                : "accountSlideUp 0.38s cubic-bezier(0.32, 0.72, 0, 1)",
            }}
          >
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-tone-300/80" />
            </div>
            <Suspense fallback={null}>
              {isAuthenticated && profile?.firstName ? (
                <div className="flex-1 min-h-0">
                  <DashboardView
                    onClose={closeAccount}
                    onLogout={handleAccountLogout}
                    initialTab={dashboardTab}
                  />
                </div>
              ) : (
                <AuthView onClose={closeAccount} />
              )}
            </Suspense>
          </div>
          <style>{`
            @keyframes accountSlideUp {
              from { transform: translateY(100%); opacity: 0.6; }
              to   { transform: translateY(0);    opacity: 1; }
            }
            @keyframes accountSlideDown {
              from { transform: translateY(0);    opacity: 1; }
              to   { transform: translateY(100%); opacity: 0.6; }
            }
            @keyframes accountFadeIn { from { opacity: 0; } to { opacity: 1; } }
            @keyframes accountFadeOut { from { opacity: 1; } to { opacity: 0; } }
          `}</style>
        </div>
      )}

      <div className="px-4 md:px-6 lg:px-8 w-full flex-1 flex flex-col">
        <div className="left-4 right-4 bg-even-evergreen rounded-t-4xl translate-y-7 z-0">
          <div className="py-6 md:py-8 lg:py-10 px-8 md:px-10 lg:px-12 flex flex-col justify-center">
            <div className="flex items-center justify-between gap-3">
              <h1 className="font-medium text-white/60 text-xl md:text-2xl lg:text-3xl">
                {tc("tableLabel", { table: mesa })}
              </h1>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={t("refreshCta")}
                  onClick={handleRefresh}
                  disabled={isRefreshing || state.isLoading}
                  className="size-9 md:size-11 rounded-full bg-white/10 border border-white/20 text-white flex items-center justify-center hover:bg-white/20 active:scale-95 transition-all disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw
                    className={`size-4 md:size-5 ${isRefreshing || state.isLoading ? "animate-spin" : ""}`}
                  />
                </button>
                {!listo ? (
                  <div className="h-9 md:h-11 w-24 md:w-28 rounded-full bg-white/10 animate-pulse" />
                ) : canOrder(restaurant, state.order) && (
                  <button
                    type="button"
                    onClick={() => navigateWithTable("/menu")}
                    className="flex items-center gap-1.5 px-4 py-2 md:px-5 md:py-2.5 rounded-full bg-white/10 border border-white/20 text-white text-sm md:text-base font-medium hover:bg-white/20 active:scale-95 transition-all cursor-pointer"
                  >
                    <Plus className="size-4 md:size-5" />
                    {t("orderCta")}
                  </button>
                )}
              </div>
            </div>
            <h2 className="font-medium text-white text-3xl md:text-4xl lg:text-5xl leading-7 md:leading-9 lg:leading-tight mt-2 md:mt-3 mb-6 md:mb-8">
              {t("subtitle")}
            </h2>
          </div>
        </div>

        <div className="flex-1 h-full flex flex-col overflow-hidden relative">
          <div className="bg-white rounded-t-4xl flex-1 z-5 flex flex-col overflow-hidden">
            {/* Mesa pagada completamente */}
            {listo && state.order?.payment_status === "paid" && !soloPedidosAbierta ? (
              <div className="flex-1 flex items-center justify-center py-8 md:py-12 text-center">
                <div>
                  <div className="mb-4 md:mb-6">
                    <div className="w-16 h-16 md:w-20 md:h-20 lg:w-24 lg:h-24 mx-auto bg-even-grass/20 rounded-full flex items-center justify-center">
                      <svg
                        className="w-8 h-8 md:w-10 md:h-10 lg:w-12 lg:h-12 text-even-evergreen"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    </div>
                  </div>
                  <h2 className="text-2xl md:text-3xl lg:text-4xl font-medium text-even-evergreen mb-2 md:mb-3">
                    {t("tableClosedTitle")}
                  </h2>
                  <p className="text-tone-600 text-base md:text-lg lg:text-xl mb-4 md:mb-6">
                    {t("tableClosedMessage")}
                  </p>
                  <button
                    onClick={handleRefresh}
                    className="bg-even-grass hover:bg-even-grass/80 text-even-evergreen px-6 md:px-8 lg:px-10 py-2 md:py-3 lg:py-4 rounded-full transition-colors text-base md:text-lg lg:text-xl"
                  >
                    {t("refreshCta")}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Contenido scrollable */}
                <div className="flex-1 overflow-y-auto px-6 md:px-8 lg:px-10 pb-60 md:pb-70 lg:pb-75">
                  {/* Items ordenados */}
                  <div className="w-full mx-auto pb-6 md:pb-8">
                    <div className="mt-6 md:mt-8" />

                    {/* Recargas con la cuenta ya en pantalla: solo gira el refresh */}
                    {!listo || (state.isLoading && !state.order) ? (
                      <BillSkeleton showImages={showImages} />
                    ) : !state.order ? (
                      <EmptyBill
                        onRefresh={handleRefresh}
                        posIssue={posIssue}
                      />
                    ) : unpaidDishes.length === 0 && paidDishes.length > 0 ? (
                      // Nada pendiente pero ya hay pagados (p. ej. pedidos de "+ Pedir")
                      <div className="mt-7 md:mt-9 mb-7 flex flex-col items-center gap-2.5 text-center">
                        <div className="size-13 md:size-14 rounded-full bg-even-grass/25 flex items-center justify-center">
                          <CheckCheck className="size-6 md:size-7 text-even-evergreen" />
                        </div>
                        <h3 className="text-xl md:text-2xl font-medium text-even-evergreen">
                          {t("allPaidTitle")}
                        </h3>
                      </div>
                    ) : unpaidDishes.length === 0 ? (
                      <div className="flex-1 flex items-center justify-center py-8 md:py-12 text-center">
                        <div>
                          <p className="text-black text-2xl md:text-3xl lg:text-4xl">
                            {t("noOrdersYet")}
                          </p>
                        </div>
                      </div>
                    ) : (
                        <div className="mt-3 divide-y divide-stroke/50">
                          {unpaidDishes.map((dish) => (
                            <div
                              key={dish.id}
                              className="py-3 md:py-4 lg:py-5 flex items-center gap-3 md:gap-4 lg:gap-5"
                            >
                              {showImages && <FotoPlatillo dish={dish} />}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <h4 className="text-base md:text-lg lg:text-xl text-black capitalize">
                                    {dish.item}
                                  </h4>
                                  {!showImages && dish.quantity > 1 && (
                                    <QtyBadge qty={dish.quantity} />
                                  )}
                                </div>
                                <ItemCustomizations
                                  customFields={dish.custom_fields}
                                  onlyPaid={true}
                                />
                              </div>
                              <p className="text-black text-base md:text-lg lg:text-xl shrink-0">
                                ${((dish.price + dish.extra_price) * dish.quantity).toFixed(2)}
                              </p>
                            </div>
                          ))}
                        </div>
                    )}
                  </div>

                  {/* Ya pagado: el chip marca lo que llegó como pedido aparte */}
                  {listo && paidDishes.length > 0 && (
                    <div className="w-full mx-auto pb-6 md:pb-8">
                      <p className="text-xs md:text-sm text-tone-500">
                        {t("alreadyPaidLabel")}
                      </p>
                      <div className="divide-y divide-stroke/50">
                        {paidDishes.map((dish) => {
                          const quien = dish.cartOrder?.paidBy?.trim();
                          return (
                            <div
                              key={`paid-${dish.id}`}
                              className="py-3 md:py-4 flex items-center gap-3 md:gap-4 text-tone-500"
                            >
                              {showImages && <FotoPlatillo dish={dish} apagada />}
                              <div className="flex-1 min-w-0 flex flex-col items-start gap-1.5">
                                <h4
                                  className={`text-base md:text-lg lg:text-xl capitalize ${unpaidDishes.length > 0 ? "line-through" : ""}`}
                                >
                                  {dish.item}
                                  {!showImages && dish.quantity > 1 ? ` ×${dish.quantity}` : ""}
                                </h4>
                                {dish.cartOrder && (
                                  <span className="text-[11px] md:text-xs px-2 py-0.5 rounded-full border border-even-shamrock/60 text-even-shamrock">
                                    {tOrdering("separateOrderBadge")}
                                  </span>
                                )}
                              </div>
                              <span className="text-base md:text-lg lg:text-xl shrink-0">
                                ${((dish.price + dish.extra_price) * dish.quantity).toFixed(2)}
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
                                  aria-hidden
                                  className="size-7 shrink-0 rounded-full bg-tone-200 flex items-center justify-center"
                                >
                                  <Check className="size-3.5 text-tone-500" strokeWidth={3} />
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Sección inferior fija */}
                {listo && unpaidDishes.length > 0 && remainingAmount > 0 && (
                  <div
                    className="fixed bottom-0 left-0 right-0 bg-white mx-4 md:mx-6 lg:mx-8 px-6 md:px-8 lg:px-10 z-10 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]"
                    style={{
                      paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
                    }}
                  >
                    <div className="pt-4 flex items-center gap-4">
                      <div className="shrink-0 min-w-31">
                        <p className="text-[26px] md:text-3xl font-medium tracking-[-0.02em] text-even-evergreen">
                          ${remainingAmount.toFixed(2)}
                        </p>
                        <p className="text-xs md:text-sm text-tone-500">
                          {t("ofTotal", { amount: `$${totalAmount.toFixed(2)}` })}
                        </p>
                      </div>
                    <button
                      onClick={handleCheckOut}
                      disabled={isProcessingPayment || remainingAmount <= 0}
                      className={`flex-1 py-3 md:py-4 rounded-full font-normal active:scale-95 transition-all text-even-evergreen text-base md:text-lg lg:text-xl ${
                        !isProcessingPayment && remainingAmount > 0
                          ? "bg-even-grass cursor-pointer animate-pulse-button"
                          : "bg-even-grass opacity-50 cursor-not-allowed"
                      }`}
                    >
                      {isProcessingPayment ? (
                        <div className="flex items-center justify-center gap-2 md:gap-3">
                          <Loader2 className="h-5 w-5 md:h-6 md:w-6 lg:h-7 lg:w-7 animate-spin" />
                          <span>{tc("loadingEllipsis")}</span>
                        </div>
                      ) : remainingAmount <= 0 ? (
                        t("tableFullyPaid")
                      ) : (
                        tc("continueCta")
                      )}
                    </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
