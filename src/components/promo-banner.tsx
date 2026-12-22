"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Phone, X } from "lucide-react";
import { promoBanner, promoEndsAtMs } from "@/lib/promo";

/**
 * Public-site promotion strip, shown above the sticky header on marketing
 * pages only (admin and auth routes do not use MarketingShell).
 *
 * Colours: BriteMJ red (#E63946), white and near-black (#0A0A0A) only.
 *
 * Hydration: the server and the first client render output the same markup.
 * Visibility is decided in the browser. A tiny inline script (allowed by the
 * site's CSP, which permits 'unsafe-inline' scripts) hides the strip before
 * it paints when the visitor already dismissed it or the promotion has ended,
 * so there is no flash and no layout jump. React state then catches up after
 * mount, so the clock and sessionStorage are never read during render.
 */

const HIDE_ATTR = "data-britemj-promo-hidden";

const prePaintScript =
  "(function(){try{var h=Date.now()>" +
  promoEndsAtMs +
  ";try{h=h||sessionStorage.getItem(" +
  JSON.stringify(promoBanner.storageKey) +
  ')==="1"}catch(e){}if(h){document.documentElement.setAttribute("' +
  HIDE_ATTR +
  '","")}}catch(e){}})();';

function isDismissed(): boolean {
  try {
    return sessionStorage.getItem(promoBanner.storageKey) === "1";
  } catch {
    return false;
  }
}

export function PromoBanner() {
  const pathname = usePathname();
  // Assume visible until the browser tells us otherwise (matches SSR output).
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const ended = Date.now() > promoEndsAtMs;
    setHidden(ended || isDismissed());
    if (ended) return;
    // Hide on the dot if the page stays open past the end time.
    const remaining = promoEndsAtMs - Date.now();
    if (remaining > 2_147_483_647) return;
    const timer = window.setTimeout(() => setHidden(true), remaining + 1000);
    return () => window.clearTimeout(timer);
  }, []);

  const dismiss = () => {
    try {
      sessionStorage.setItem(promoBanner.storageKey, "1");
    } catch {
      // Storage unavailable: still hide for this page view.
    }
    document.documentElement.setAttribute(HIDE_ATTR, "");
    setHidden(true);
  };

  if (!promoBanner.enabled) return null;
  if (pathname?.startsWith("/admin") || pathname?.startsWith("/auth")) return null;
  // Already on the promo page: no need to repeat the offer strip.
  if (pathname === promoBanner.formPath) return null;
  if (hidden) return null;

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html:
            "html[" + HIDE_ATTR + "] [data-promo-banner]{display:none!important}",
        }}
      />
      <script dangerouslySetInnerHTML={{ __html: prePaintScript }} />
      <aside
        data-promo-banner=""
        aria-label="Promotion"
        className="relative w-full overflow-x-clip border-b-[3px] border-[#E63946] bg-[#0A0A0A] text-white"
      >
        <div className="container flex items-center gap-3 py-2.5 pr-12 sm:gap-4 sm:pr-14 min-[1440px]:px-16 min-[1440px]:justify-center min-[1440px]:py-2.5">
          <div className="min-w-0 flex-1 min-[1440px]:flex-none">
            {/* Mobile copy */}
            <p className="font-heading text-[15px] font-bold leading-snug sm:hidden">
              <span className="text-[#E63946]">30% off</span> all BriteMJ
              Technologies full packages
              <span className="block font-sans text-xs font-medium leading-snug text-white/90">
                Security &amp; smart systems · Equipment + installation
              </span>
              <span className="block font-sans text-xs font-medium leading-snug text-white/90">
                New &amp; existing clients · Valid until 31 Jan 2027
              </span>
            </p>
            {/* Tablet / desktop copy */}
            <p className="hidden text-sm leading-snug sm:block min-[1440px]:text-[15px]">
              <span className="font-heading font-extrabold text-[#E63946]">
                30% off
              </span>{" "}
              <span className="font-semibold">
                all BriteMJ Technologies security &amp; smart-systems full
                packages
              </span>{" "}
              <span className="text-white/90">(equipment + installation)</span>
              <span className="text-white/90">
                {" "}
                · New &amp; existing clients · Valid until 31 Jan 2027
              </span>
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 sm:mt-1.5 min-[1440px]:mt-0 min-[1440px]:hidden">
              <CtaAndPhone />
            </div>
          </div>

          <div className="hidden shrink-0 items-center gap-4 min-[1440px]:flex">
            <CtaAndPhone />
          </div>
        </div>

        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss promotion banner"
          className="absolute right-1 top-1 inline-flex h-11 w-11 items-center justify-center rounded-md text-white/90 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:right-2 sm:top-1/2 sm:-translate-y-1/2"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </aside>
    </>
  );
}

function CtaAndPhone() {
  return (
    <>
      <Link
        href={promoBanner.formPath}
        className="inline-flex min-h-[40px] items-center justify-center rounded-md bg-white px-4 py-2 font-heading text-sm font-bold text-[#0A0A0A] shadow-sm transition-colors hover:bg-[#E63946] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0A]"
      >
        Get 30% Off
      </Link>
      <a
        href="tel:+233203412477"
        className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <Phone className="h-4 w-4 text-[#E63946]" aria-hidden="true" />
        020 341 2477
      </a>
    </>
  );
}
