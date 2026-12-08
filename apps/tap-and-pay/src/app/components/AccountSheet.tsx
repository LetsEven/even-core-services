"use client";

import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { useModalBackClose } from "@/app/hooks/useModalBackClose";
import { lockScroll, unlockScroll } from "@/app/utils/scrollLock";

const AuthView = lazy(() => import("@/app/components/AuthView"));
const DashboardView = lazy(() => import("@/app/components/DashboardView"));

export type DashboardTab = "profile" | "cards" | "history" | "support";

const ANIMATION_MS = 380;

// Estado del modal. Con ?dashboard=cards (regreso de agregar tarjeta) abre en tarjetas.
export function useAccountSheet() {
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<DashboardTab>("profile");

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("dashboard") !== "cards") return;
    setTab("cards");
    setIsOpen(true);
    url.searchParams.delete("dashboard");
    window.history.replaceState({}, "", url);
  }, []);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => {
    setIsOpen(false);
    setTab("profile");
  }, []);

  return { isOpen, tab, open, close };
}

// Modal de cuenta (login o dashboard) que sube sobre la pantalla actual, igual que en los demás servicios.
export default function AccountSheet({
  initialTab = "profile",
  onClose,
}: {
  initialTab?: DashboardTab;
  onClose: () => void;
}) {
  const { isAuthenticated, profile, logout } = useAuth();
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    lockScroll();
    return unlockScroll;
  }, []);

  const close = (afterClose?: () => void) => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      onClose();
      afterClose?.();
    }, ANIMATION_MS);
  };

  const showDashboard = isAuthenticated && !!profile?.firstName;
  // AuthView apila su propia capa encima para retroceder entre pasos
  useModalBackClose(true, () => close());

  return (
    <div>
      <div
        className="fixed inset-0 z-1000 bg-black/30 backdrop-blur-sm"
        style={{
          animation: isClosing
            ? "accountFadeOut 0.38s cubic-bezier(0.32, 0.72, 0, 1) forwards"
            : "accountFadeIn 0.38s cubic-bezier(0.32, 0.72, 0, 1)",
        }}
        onClick={() => close()}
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
          animation: isClosing
            ? "accountSlideDown 0.38s cubic-bezier(0.32, 0.72, 0, 1) forwards"
            : "accountSlideUp 0.38s cubic-bezier(0.32, 0.72, 0, 1)",
        }}
      >
        <div className="flex justify-center pt-3 pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full bg-tone-300/80" />
        </div>
        <Suspense fallback={null}>
          {showDashboard ? (
            <div className="flex-1 min-h-0">
              <DashboardView
                onClose={() => close()}
                // Cerrar con animación antes de limpiar la sesión, sin flash de AuthView
                onLogout={() => close(logout)}
                initialTab={initialTab}
              />
            </div>
          ) : (
            <AuthView onClose={() => close()} />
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
  );
}
