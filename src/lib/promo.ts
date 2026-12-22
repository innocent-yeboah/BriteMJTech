/**
 * Website promo banner configuration.
 *
 * To switch the banner off manually, set enabled to false (one line) and
 * redeploy. The banner also hides itself automatically after endsAt.
 *
 * DRAFT: the 30% promotion terms were confirmed by Innocent on 22 Dec 2026.
 */
export const promoBanner = {
  /** Master switch. Set to false to remove the banner everywhere. */
  enabled: true,
  /** Last moment the banner may show. Accra is UTC+0, so this is 23:59:59 on 31 Jan 2027 in Accra. */
  endsAt: "2027-01-31T23:59:59Z",
  /** Versioned sessionStorage key: dismissing this promo never hides a future one. */
  storageKey: "britemj_promo_30_jan2027_dismissed",
} as const;

/** Epoch milliseconds of the end of the promotion. */
export const promoEndsAtMs = Date.parse(promoBanner.endsAt);
