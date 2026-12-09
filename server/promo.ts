// Promo codes that grant free scans.
//
// Add a new code by adding one line to PROMO_CODES — no other changes are
// needed. Codes are matched case-insensitively (input is uppercased before
// lookup), so CATFISHFINDER1 also matches "catfishfinder1".
// Validation always happens on the server (see storage.redeemPromoCode);
// the client never decides whether a code is valid.

export interface PromoCode {
  code: string;
  description: string;
}

export const PROMO_CODES: Record<string, PromoCode> = {
  CATFISHFINDER1: {
    code: "CATFISHFINDER1",
    description: "Free scans — launch promo",
  },
};

export function normalizePromoCode(input: string): string {
  return input.trim().toUpperCase();
}

export function getPromoCode(input: string): PromoCode | undefined {
  return PROMO_CODES[normalizePromoCode(input)];
}
