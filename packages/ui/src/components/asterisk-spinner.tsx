import { cn } from "../lib/cn";
import { EVEN_ASTERISK_PATH } from "./even-asterisk";

export type AsteriskSpinnerProps = { className?: string };

/** Asterisco de Even girando: loader dentro de botones (toma el color del texto). */
export function AsteriskSpinner({ className = "size-5" }: AsteriskSpinnerProps) {
  return (
    <svg
      viewBox="350 350 300 300"
      fill="currentColor"
      aria-hidden="true"
      className={cn("shrink-0 animate-[spin_1.4s_linear_infinite]", className)}
    >
      <path d={EVEN_ASTERISK_PATH} />
    </svg>
  );
}
