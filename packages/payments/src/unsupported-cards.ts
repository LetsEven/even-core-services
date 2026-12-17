/** BINs de débito Banorte que Ecart rechaza con tarjeta manual (código 87). Mantener igual que `unsupportedCards.js` en even-backend. */
const BANORTE_DEBIT_BINS = new Set([
  "418914", "418928", "425983", "433454", "440955", "442192", "474518",
  "476588", "480078", "486870", "491566", "491567", "495166", "506340",
  "511114", "516594", "516685", "518847", "526424",
]);

/** Solo con los 16 dígitos completos, para no avisar mientras se escribe. */
export function isBanorteDebitCard(cardNumber: string): boolean {
  const digits = cardNumber.replace(/\D/g, "");
  return digits.length === 16 && BANORTE_DEBIT_BINS.has(digits.slice(0, 6));
}
