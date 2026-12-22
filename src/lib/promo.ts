/**
 * Website promo banner + promo form configuration.
 *
 * To switch the promotion off manually, set enabled to false (one line) and
 * redeploy. The banner and the /promo form also switch off automatically
 * after endsAt.
 *
 * Promotion terms were confirmed by Innocent on 22 Dec 2026.
 */
export const promoBanner = {
  /** Master switch. Set to false to remove the banner and close the promo form. */
  enabled: true,
  /** Last moment the promotion is open. Accra is UTC+0, so this is 23:59:59 on 31 Jan 2027 in Accra. */
  endsAt: "2027-01-31T23:59:59Z",
  /** Versioned sessionStorage key: dismissing this promo never hides a future one. */
  storageKey: "britemj_promo_30_jan2027_dismissed",
  /** Where the banner's call-to-action button goes. */
  formPath: "/promo",
} as const;

/** Epoch milliseconds of the end of the promotion. */
export const promoEndsAtMs = Date.parse(promoBanner.endsAt);

/** True while the promotion is switched on and has not ended. */
export function isPromoOpen(now: number = Date.now()): boolean {
  return promoBanner.enabled && now <= promoEndsAtMs;
}

/** The six services covered by the 30% promotion (Starlink is excluded). */
export const promoServices = [
  "CCTV Camera Installation",
  "Security & Electric Fencing",
  "Networking",
  "Remote Gate Control",
  "Video Intercom",
  "Smart Security Systems",
] as const;

export const promoClientTypes = ["New client", "Existing client"] as const;

/** Prefix written at the start of leads.message so promo leads stand out in the admin area. */
export const PROMO_LEAD_TAG = "[30% OFF PROMO — Valid until 31 Jan 2027";
