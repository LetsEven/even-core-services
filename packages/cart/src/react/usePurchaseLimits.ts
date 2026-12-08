import { useEffect, useState } from "react";
import type { PurchaseLimit, PurchaseLimitsService } from "../purchaseLimits";
import type { UseAuth } from "./types";

type LimitMap = Map<number, PurchaseLimit>;

export interface PurchaseLimitsDeps {
  purchaseLimitsService: Pick<PurchaseLimitsService, "getForRestaurant">;
  useAuth: UseAuth;
  /** El guest id de Even del navegador (localStorage "even-guest-id"). */
  getGuestId: () => string | null;
}

export function createUsePurchaseLimits({
  purchaseLimitsService,
  useAuth,
  getGuestId,
}: PurchaseLimitsDeps) {
  // Una sola petición por restaurante+comensal para todos los platillos
  const cache = new Map<string, Promise<LimitMap>>();
  const subscribers = new Set<() => void>();

  /** Vuelve a pedir los topes (p. ej. después de pagar). */
  function invalidate() {
    cache.clear();
    subscribers.forEach((notify) => notify());
  }

  async function fetchMap(
    restaurantId: number,
    userId: string | null,
    guestId: string | null,
  ): Promise<LimitMap> {
    const response = await purchaseLimitsService.getForRestaurant(
      restaurantId,
      { user_id: userId, guest_id: guestId },
    );
    const map: LimitMap = new Map();
    for (const l of response.success && response.data ? response.data : []) {
      map.set(Number(l.menu_item_id), l);
    }
    return map;
  }

  function usePurchaseLimits(restaurantId: number | null): LimitMap {
    const { isAuthenticated, isLoading, user } = useAuth();
    const userId = isAuthenticated && user?.id ? String(user.id) : null;
    const [map, setMap] = useState<LimitMap>(new Map());
    const [version, setVersion] = useState(0);

    useEffect(() => {
      const notify = () => setVersion((v) => v + 1);
      subscribers.add(notify);
      return () => {
        subscribers.delete(notify);
      };
    }, []);

    useEffect(() => {
      const guestId = userId ? null : getGuestId();
      if (!restaurantId || isLoading || (!userId && !guestId)) {
        setMap(new Map());
        return;
      }
      let cancelled = false;
      const key = `${restaurantId}:${userId ?? guestId}`;
      let promise = cache.get(key);
      if (!promise) {
        promise = fetchMap(restaurantId, userId, guestId);
        cache.set(key, promise);
        promise.catch(() => cache.delete(key));
      }
      promise
        .then((result) => {
          if (!cancelled) setMap(result);
        })
        .catch(() => {
          if (!cancelled) setMap(new Map());
        });
      return () => {
        cancelled = true;
      };
    }, [restaurantId, isLoading, userId, version]);

    return map;
  }

  return { usePurchaseLimits, invalidate };
}
