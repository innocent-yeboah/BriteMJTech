import type { MetadataRoute } from "next";
import { services } from "@/lib/data";

/**
 * Public marketing sitemap.
 *
 * Kept deliberately simple and static-safe: no DB calls, no secrets, no
 * force-static/revalidate edge cases that have caused production 500s.
 * Canonical host comes from NEXT_PUBLIC_SITE_URL with a hard fallback.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://britemjtechnologies.com"
  ).replace(/\/$/, "");

  // lastmod values are tied to real commits on main (see git history), not the
  // build time, so crawlers only see a newer date when public content changed.
  // Update these when a public page's content or shared header/footer/CTAs change.
  //
  // 2026-11-24: latest change visible on public pages. Commits dea2d64,
  // f0d9bfc and a462d27 changed the Instagram/Facebook links and the WhatsApp
  // number used by the shared footer and CTAs, and 07f0f8e changed the lead
  // form feedback on /contact, /quote and the footer newsletter form.
  const lastModified = new Date("2026-11-24T00:00:00.000Z");
  // Privacy and Terms: date of the last commit that changed the page text
  // itself (git log --follow; the 2026-09-29 move into the (marketing) route
  // group was a pure rename). Shared header/footer changes are not counted.
  const privacyLastModified = new Date("2026-09-03T00:00:00.000Z"); // 8e31f8c
  const termsLastModified = new Date("2026-08-02T00:00:00.000Z"); // 68ebf98

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    {
      url: `${base}/services`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      // Typical installations (illustrative examples). URL kept as /projects.
      url: `${base}/projects`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${base}/about`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.75,
    },
    {
      url: `${base}/contact`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${base}/quote`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.95,
    },
    {
      url: `${base}/privacy`,
      lastModified: privacyLastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${base}/terms`,
      lastModified: termsLastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  const serviceEntries: MetadataRoute.Sitemap = services.map((service) => ({
    url: `${base}/services/${service.slug}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.9,
  }));

  return [...staticEntries, ...serviceEntries];
}
