import { createUsePurchaseLimits } from "@even/cart/react";
import { purchaseLimitsService } from "@/app/services/purchaseLimits.service";
import { useAuth } from "@/app/context/AuthContext";

export { availableToAdd, isPurchaseLimitError } from "@even/cart";

export const {
  usePurchaseLimits,
  invalidate: invalidatePurchaseLimits,
} = createUsePurchaseLimits({
  purchaseLimitsService,
  useAuth,
  getGuestId: () =>
    typeof window === "undefined"
      ? null
      : localStorage.getItem("even-guest-id"),
});
