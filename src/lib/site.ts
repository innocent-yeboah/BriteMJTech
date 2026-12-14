/**
 * Central site configuration for Brite MJ Technologies.
 * Company facts, navigation, and contact channels live here so they can be
 * referenced consistently across pages, metadata, and structured data.
 */

/** "0203412477" -> "+233203412477" (international format for schema.org). */
function toE164(local: string, dial = "233"): string {
  const digits = local.replace(/\D/g, "");
  if (digits.startsWith(dial)) return "+" + digits;
  return "+" + dial + digits.replace(/^0/, "");
}

const mapPlace = "Spintex Shell Signboard, Accra, Ghana";

/**
 * Social profile URLs. An empty string hides that icon in the footer and keeps
 * it out of the schema.org sameAs list (set linkedin to "" to hide LinkedIn).
 */
const social: Record<"facebook" | "instagram" | "tiktok" | "linkedin", string> = {
  facebook: "https://www.facebook.com/1061913280344627",
  instagram: "https://www.instagram.com/britemjtechnologies/",
  tiktok: "https://www.tiktok.com/@britemjtechnologies",
  linkedin: "https://www.linkedin.com/in/brite-m-j-tech",
};

const rawWhatsApp =
  process.env.NEXT_PUBLIC_COMPANY_WHATSAPP?.replace(/\D/g, "") || "233203412477";

export const siteConfig = {
  name: "Brite MJ Technologies",
  shortName: "Brite MJ",
  tagline: "CCTV, fencing & access — installed in Accra.",
  description:
    "Brite MJ Technologies installs CCTV, electric fencing, networking, and gate/intercom systems for homes and businesses across Accra and Greater Accra.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://britemjtechnologies.com",
  address: {
    street: "Spintex — Shell Signboard",
    city: "Accra",
    region: "Greater Accra",
    country: "Ghana",
    full: "Spintex-Shell Signboard, Accra, Ghana",
  },
  contact: {
    phone: process.env.NEXT_PUBLIC_COMPANY_PHONE || "0203412477",
    phoneAlt: process.env.NEXT_PUBLIC_COMPANY_PHONE_ALT || "0546847109",
    email:
      process.env.NEXT_PUBLIC_COMPANY_EMAIL || "info@britemjtechnologies.com",
    whatsapp: rawWhatsApp,
    phoneIntl: toE164(process.env.NEXT_PUBLIC_COMPANY_PHONE || "0203412477"),
    phoneAltIntl: toE164(process.env.NEXT_PUBLIC_COMPANY_PHONE_ALT || "0546847109"),
  },
  hours: [
    { day: "Monday – Friday", time: "8:00 AM – 6:00 PM" },
    { day: "Saturday", time: "9:00 AM – 4:00 PM" },
    { day: "Sunday", time: "Emergency only" },
  ],
  social,
  /** Google Maps links for the landmark address (no street address supplied yet). */
  maps: {
    place: mapPlace,
    embedUrl: "https://www.google.com/maps?q=" + encodeURIComponent(mapPlace) + "&output=embed",
    directionsUrl:
      "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(mapPlace),
  },
  /**
   * Google Business Profile / Maps listing URL for review CTAs.
   * Set NEXT_PUBLIC_GOOGLE_BUSINESS_URL once the listing is verified.
   */
  googleBusinessUrl:
    process.env.NEXT_PUBLIC_GOOGLE_BUSINESS_URL?.trim() || "",
} as const;

export const whatsappMessage =
  "Hi Brite MJ — I want someone to look at security for my property. When can you come for a site visit?";

export function whatsappLink(message: string = whatsappMessage): string {
  return `https://wa.me/${siteConfig.contact.whatsapp}?text=${encodeURIComponent(
    message,
  )}`;
}

export function telLink(phone: string = siteConfig.contact.phone): string {
  return `tel:${phone.replace(/\s/g, "")}`;
}

export const mainNav = [
  { title: "Home", href: "/" },
  { title: "Services", href: "/services" },
  { title: "Examples", href: "/projects" },
  { title: "About", href: "/about" },
  { title: "Contact", href: "/contact" },
] as const;

export const companyStats = [
  { display: "Accra", label: "Based in Spintex" },
  { display: "Free", label: "Site inspections" },
  { display: "Mon–Sat", label: "Open · emergency line on Sundays" },
  { display: "One team", label: "Quote to handover" },
] as const;
