export const CAP_MIN_CENTS = 100;
export const PER_DEFAULT_CENTS = 50_000;
export const DAY_DEFAULT_CENTS = 200_000;
export const PER_CEILING_CENTS = 250_000;
export const DAY_CEILING_CENTS = 1_000_000;

export type TextScale = "md" | "lg" | "xl";

export function looksSecret(value: string): boolean {
  const compact = value.replace(/[\s-]/g, "");
  return /\b(password|passwd|cvv|cvc|pin|ssn)\b/i.test(value) || /\d{13,19}/.test(compact);
}
