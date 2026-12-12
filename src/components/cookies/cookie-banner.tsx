"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  acceptedAllConsent,
  defaultEssentialConsent,
  readCookieConsent,
  writeCookieConsent,
  type CookieConsent,
} from "@/lib/cookies";

/**
 * Cookie notice for public pages. Essential cookies always run; analytics /
 * marketing (GA4 / Meta Pixel) stay off until the visitor accepts.
 */
export function CookieBanner() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [mounted, setMounted] = useState(false);

  const hideOnPrivate =
    pathname.startsWith("/admin") || pathname.startsWith("/auth");

  useEffect(() => {
    setMounted(true);
    if (hideOnPrivate) {
      setVisible(false);
      return;
    }

    const existing = readCookieConsent();
    setVisible(!existing);

    const onOpenPreferences = () => setVisible(true);
    window.addEventListener("britemj:cookie-preferences", onOpenPreferences);
    return () => {
      window.removeEventListener(
        "britemj:cookie-preferences",
        onOpenPreferences,
      );
    };
  }, [hideOnPrivate]);

  useEffect(() => {
    if (!mounted || hideOnPrivate) return;
    document.documentElement.dataset.cookieBanner = visible ? "open" : "closed";
    return () => {
      delete document.documentElement.dataset.cookieBanner;
    };
  }, [mounted, visible, hideOnPrivate]);

  if (!mounted || hideOnPrivate || !visible) return null;

  const save = (consent: CookieConsent) => {
    writeCookieConsent(consent);
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-labelledby="cookie-banner-title"
      aria-describedby="cookie-banner-desc"
      className="fixed inset-x-0 bottom-0 z-40 md:inset-x-auto md:bottom-6 md:left-6 md:max-w-md"
    >
      <div className="border-t border-slate-200 bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-card-hover md:rounded-2xl md:border md:p-5">
        <h2
          id="cookie-banner-title"
          className="sr-only md:not-sr-only md:font-heading md:text-base md:font-bold md:text-brand-950"
        >
          Cookies on this site
        </h2>
        <p
          id="cookie-banner-desc"
          className="text-xs leading-snug text-slate-600 md:mt-2 md:text-sm md:leading-relaxed"
        >
          We use essential cookies to keep the site secure<span className="hidden md:inline"> and run staff login</span>.
          Optional analytics or marketing cookies stay off unless you accept.
          See our{" "}
          <Link
            href="/privacy#cookies"
            className="font-medium text-brand-800 underline underline-offset-2 hover:text-accent"
          >
            Privacy Policy
          </Link>
          .
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 md:mt-4 md:flex md:flex-wrap">
          <button
            type="button"
            onClick={() => save(acceptedAllConsent())}
            className="inline-flex items-center justify-center rounded-lg bg-accent-ink px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-700"
          >
            Accept all
          </button>
          <button
            type="button"
            onClick={() => save(defaultEssentialConsent())}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-brand-950 transition-colors hover:bg-slate-50"
          >
            Essential only
          </button>
        </div>
      </div>
    </div>
  );
}
