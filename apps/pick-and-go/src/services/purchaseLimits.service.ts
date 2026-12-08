import { createPurchaseLimitsService } from "@even/cart";
import { requestWithAuth } from "./request-helper";

export const purchaseLimitsService = createPurchaseLimitsService(requestWithAuth);
