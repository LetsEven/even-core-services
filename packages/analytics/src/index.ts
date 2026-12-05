import posthog from "posthog-js";
import { POSTHOG_PROXY_PATH, posthogUiHost } from "./next";

export type EvenService =
  | "pick-and-go"
  | "flex-bill"
  | "tap-to-pay"
  | "tap-order-and-pay"
  | "room-service"
  | "retail";

export interface AnalyticsConfig {
  service: EvenService;
  appSource: "standalone" | "monorepo";
  key?: string;
}

let enabled = false;
let baseProps: Record<string, string> = {};

const GUEST_ID_KEY = "even-guest-id";

/** Mismo id y formato que GuestContext, creado antes para que PostHog arranque con el id de Even. */
export function ensureGuestId(): string | undefined {
  try {
    let id = localStorage.getItem(GUEST_ID_KEY);
    if (!id) {
      id = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
      localStorage.setItem(GUEST_ID_KEY, id);
    }
    return id;
  } catch {
    return undefined;
  }
}

// Solo en la primera visita: si no, tras un logout se volvería a usar el id ya ligado al usuario anterior.
function hasPosthogState(key: string) {
  const name = `ph_${key}_posthog`;
  try {
    return localStorage.getItem(name) != null || document.cookie.includes(`${name}=`);
  } catch {
    return true;
  }
}

export function initAnalytics({ service, appSource, key = process.env.NEXT_PUBLIC_POSTHOG_KEY }: AnalyticsConfig) {
  if (!key || typeof window === "undefined" || enabled) return;
  const guestId = hasPosthogState(key) ? undefined : ensureGuestId();
  posthog.init(key, {
    bootstrap: guestId ? { distinctID: guestId } : undefined,
    api_host: POSTHOG_PROXY_PATH,
    ui_host: posthogUiHost(),
    defaults: "2025-05-24",
    person_profiles: "identified_only",
    cross_subdomain_cookie: true,
    capture_exceptions: true,
    session_recording: {
      maskAllInputs: false,
      maskInputOptions: { password: true },
      maskInputFn: (text, element) =>
        element?.getAttribute("autocomplete") === "one-time-code" ? "*".repeat(text.length) : text,
      maskTextSelector: ".ph-mask",
    },
  });
  baseProps = { service, app_source: appSource };
  posthog.register(baseProps);
  enabled = true;
}

export interface DinerIdentity {
  id: string;
  accountType?: string;
  firstName?: string;
  guestId?: string | null;
}

export function identifyDiner({ id, accountType, firstName, guestId }: DinerIdentity) {
  if (!enabled || posthog.get_distinct_id() === id) return;
  posthog.identify(id, { account_type: accountType, first_name: firstName, guest_id: guestId ?? undefined });
}

export function setGuest(guestId: string | null) {
  if (!enabled || !guestId) return;
  posthog.register({ guest_id: guestId });
}

export function setRestaurantGroup(restaurant: { id: number | string; name?: string }, branchNumber?: number | null) {
  if (!enabled) return;
  posthog.group("restaurant", String(restaurant.id), restaurant.name ? { name: restaurant.name } : undefined);
  if (branchNumber != null) {
    posthog.group("branch", `${restaurant.id}-${branchNumber}`, {
      restaurant_id: String(restaurant.id),
      branch_number: branchNumber,
    });
  }
}

export function resetAnalytics() {
  if (!enabled) return;
  posthog.reset();
  posthog.register(baseProps);
}

export function captureError(error: unknown, properties?: Record<string, unknown>) {
  if (!enabled) return;
  posthog.captureException(error, properties);
}

export { posthog };
