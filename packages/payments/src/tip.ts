/** Porcentajes de propina que ofrecen las apps (además de "$"; $0 solo se elige ahí). */
export const TIP_PRESETS = [10, 15, 20] as const;

/** Porcentaje con el que arranca el selector de propina. */
export const DEFAULT_TIP_PERCENTAGE = 15;

/** Monto mínimo de compra (con propina y comisión) para poder pagar. */
export const MINIMUM_AMOUNT = 20;

/**
 * Propina de `pct` % sobre `base`. Sin redondear, igual que even-backend: la
 * propina viaja y se suma cruda; solo el total final se redondea a centavos
 * (`calculateCommissions`: `r2(base + propina + comisión cliente)`).
 */
export function computeTipAmount(base: number, pct: number): number {
  return (base * pct) / 100;
}
