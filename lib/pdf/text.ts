/**
 * Helvetica (WinAnsi) cannot draw ₱ — @react-pdf then substitutes ±.
 * Amounts are shown as plain figures (no ₱, no PHP).
 */
export function sanitizePdfText(value: string): string {
  return value
    .replace(/₱/g, "")
    .replace(/\bPHP\b\s*/gi, "")
    .replace(/\u00B1/g, "")
    .replace(/±/g, "")
    .replace(/[—–−]/g, "-")
    .replace(/×/g, "x")
    .replace(/\s{2,}/g, " ")
    .trim();
}
