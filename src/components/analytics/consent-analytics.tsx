"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import {
  getGaMeasurementId,
  getMetaPixelId,
  getTikTokPixelId,
} from "@/lib/analytics";
import { readCookieConsent, type CookieConsent } from "@/lib/cookies";

/**
 * Loads GA4, Meta Pixel and TikTok Pixel only after cookie consent:
 *  - GA4 needs consent.analytics + NEXT_PUBLIC_GA_MEASUREMENT_ID
 *  - Meta Pixel needs consent.marketing + NEXT_PUBLIC_META_PIXEL_ID
 *  - TikTok Pixel needs consent.marketing + NEXT_PUBLIC_TIKTOK_PIXEL_ID
 * Listens for consent changes so Accept all enables trackers without reload.
 *
 * Page views: each tracker records the FIRST page view itself when it loads
 * (GA4 via gtag config, Meta/TikTok via the loader snippet). Client-side
 * navigations (App Router does not reload the page) are reported by
 * useRouteChange below, which deliberately skips the initial path so nothing
 * is double-counted.
 */
export function ConsentAnalytics() {
  const pathname = usePathname();
  const [consent, setConsent] = useState<CookieConsent | null>(null);
  const hide =
    pathname.startsWith("/admin") || pathname.startsWith("/auth");

  useEffect(() => {
    if (hide) {
      setConsent(null);
      return;
    }
    setConsent(readCookieConsent());

    const onConsent = (event: Event) => {
      const detail = (event as CustomEvent<CookieConsent>).detail;
      setConsent(detail);
    };
    window.addEventListener("britemj:cookie-consent", onConsent);
    return () => {
      window.removeEventListener("britemj:cookie-consent", onConsent);
    };
  }, [hide, pathname]);

  if (hide || !consent) return null;

  const gaId = getGaMeasurementId();
  const pixelId = getMetaPixelId();
  const tiktokId = getTikTokPixelId();
  const enableGa = Boolean(consent.analytics && gaId);
  const enablePixel = Boolean(consent.marketing && pixelId);
  const enableTikTok = Boolean(consent.marketing && tiktokId);

  return (
    <>
      {enableGa && gaId ? <GoogleAnalytics measurementId={gaId} /> : null}
      {enablePixel && pixelId ? <MetaPixel pixelId={pixelId} /> : null}
      {enableTikTok && tiktokId ? <TikTokPixel pixelId={tiktokId} /> : null}
    </>
  );
}

/**
 * Calls `onChange` whenever the pathname changes after this component
 * mounted. The path present at mount is NOT reported (the tracker's own
 * loader already reports it), which prevents double-firing on first load.
 * Query-string-only changes are intentionally ignored (filters, tokens).
 */
function useRouteChange(onChange: (pathname: string) => void) {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);
  const handler = useRef(onChange);
  handler.current = onChange;

  useEffect(() => {
    if (lastPath.current === null) {
      lastPath.current = pathname;
      return;
    }
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    handler.current(pathname);
  }, [pathname]);
}

function GoogleAnalytics({ measurementId }: { measurementId: string }) {
  useRouteChange((path) => {
    if (typeof window.gtag !== "function") return;
    window.gtag("event", "page_view", {
      page_path: path,
      page_location: window.location.href,
      page_title: document.title,
    });
  });

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', '${measurementId}', { anonymize_ip: true });
        `}
      </Script>
    </>
  );
}

function MetaPixel({ pixelId }: { pixelId: string }) {
  useRouteChange(() => {
    if (typeof window.fbq !== "function") return;
    window.fbq("track", "PageView");
  });

  return (
    <>
      <Script id="meta-pixel-init" strategy="afterInteractive">
        {`
          !function(f,b,e,v,n,t,s)
          {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
          n.callMethod.apply(n,arguments):n.queue.push(arguments)};
          if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
          n.queue=[];t=b.createElement(e);t.async=!0;
          t.src=v;s=b.getElementsByTagName(e)[0];
          s.parentNode.insertBefore(t,s)}(window, document,'script',
          'https://connect.facebook.net/en_US/fbevents.js');
          fbq('init', '${pixelId}');
          fbq('track', 'PageView');
        `}
      </Script>
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          src={`https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1`}
          alt=""
        />
      </noscript>
    </>
  );
}

function TikTokPixel({ pixelId }: { pixelId: string }) {
  useRouteChange(() => {
    if (typeof window.ttq?.page !== "function") return;
    window.ttq.page();
  });

  return (
    <Script id="tiktok-pixel-init" strategy="afterInteractive">
      {`
        !function (w, d, t) {
          w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=document.createElement("script");n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};
          ttq.load('${pixelId}');
          ttq.page();
        }(window, document, 'ttq');
      `}
    </Script>
  );
}
