import type { Metadata } from "next";
import { siteConfig } from "@/lib/site";
import { services } from "@/lib/data";

const defaultOgImage = {
  url: "/images/og/default.jpg",
  width: 1200,
  height: 630,
  alt: "Brite MJ Technologies technicians installing security systems in Accra",
};

export const defaultKeywords = [
  "CCTV installation Accra",
  "security systems Accra",
  "electric fencing Ghana",
  "security fencing Accra",
  "video intercom Ghana",
  "remote gate control Accra",
  "networking installation Accra",
  "smart security systems Ghana",
  "Brite MJ Technologies",
  "Spintex security company",
  "free site inspection Accra",
] as const;

/**
 * Keep meta descriptions inside what search results show (about 155 characters),
 * cutting at a sentence end where one falls late enough, else at a word.
 */
export function trimDescription(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max);
  const sentenceEnd = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("."));
  if (sentenceEnd >= 80) return slice.slice(0, sentenceEnd + 1);
  const wordEnd = slice.lastIndexOf(" ");
  return slice.slice(0, wordEnd > 0 ? wordEnd : max).replace(/[,;:—-]+$/, "") + "…";
}

type PageSeoInput = {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  image?: string;
  noIndex?: boolean;
};

/**
 * Shared metadata factory so every public page gets consistent
 * canonical, Open Graph, and Twitter tags for Accra search visibility.
 */
export function createPageMetadata({
  title,
  description,
  path,
  keywords = [],
  image,
  noIndex = false,
}: PageSeoInput): Metadata {
  const url = path === "/" ? siteConfig.url : `${siteConfig.url}${path}`;
  description = trimDescription(description);
  const ogImage = image
    ? {
        url: image,
        width: 1200,
        height: 630,
        alt: title,
      }
    : defaultOgImage;

  return {
    title,
    description,
    keywords: [...defaultKeywords, ...keywords],
    alternates: {
      canonical: path,
    },
    openGraph: {
      type: "website",
      locale: "en_GH",
      url,
      siteName: siteConfig.name,
      title: `${title} | ${siteConfig.name}`,
      description,
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${siteConfig.name}`,
      description,
      images: [ogImage.url],
    },
    robots: noIndex
      ? { index: false, follow: false, nocache: true }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
  };
}

const staticPublicRoutes = [
  {
    path: "/",
    title: "Smart Security Systems for Home and Business",
    description:
      "CCTV, fencing, networking, and smart access systems for homes and businesses in Accra. Free site inspection. No pressure — just expert advice.",
    priority: 1,
    changeFrequency: "weekly" as const,
    image: "/images/og/default.jpg",
  },
  {
    path: "/services",
    title: "Security Services in Accra",
    description:
      "Professional CCTV installation, security and electric fencing, networking, remote gate control, video intercom, and smart security systems across Accra, Ghana.",
    priority: 0.95,
    changeFrequency: "weekly" as const,
    image: "/images/hero/cctv-install.webp",
  },
  {
    path: "/projects",
    title: "Typical Installations",
    description:
      "Examples of the kinds of systems we design and install across Accra and Ghana — CCTV, fencing, access control, and smart systems. Illustrative examples; ask us for a tailored proposal.",
    priority: 0.85,
    changeFrequency: "weekly" as const,
    image: "/images/projects/gated-residence.webp",
  },
  {
    path: "/about",
    title: "About Brite MJ Technologies",
    description:
      "Learn about Brite MJ Technologies — a trusted security and smart systems company based at Spintex, Accra, protecting homes, businesses, and institutions.",
    priority: 0.75,
    changeFrequency: "monthly" as const,
    image: "/images/hero/team-install.webp",
  },
  {
    path: "/contact",
    title: "Contact Us",
    description:
      "Contact Brite MJ Technologies in Accra for a free site inspection, security advice, or support. Call, WhatsApp, or send a message today.",
    priority: 0.9,
    changeFrequency: "monthly" as const,
    image: "/images/og/default.jpg",
  },
  {
    path: "/quote",
    title: "Get a Free Security Quote",
    description:
      "Request a free, no-obligation security quote from Brite MJ Technologies. Tell us about your property and we will recommend the right system.",
    priority: 0.95,
    changeFrequency: "monthly" as const,
    image: "/images/og/default.jpg",
  },
  {
    path: "/privacy",
    title: "Privacy Policy",
    description:
      "How Brite MJ Technologies collects, uses, stores, and protects personal information from website visitors and customers.",
    priority: 0.3,
    changeFrequency: "yearly" as const,
    image: "/images/og/default.jpg",
  },
  {
    path: "/terms",
    title: "Terms of Service",
    description:
      "Terms governing use of the Brite MJ Technologies website and related service enquiries.",
    priority: 0.3,
    changeFrequency: "yearly" as const,
    image: "/images/og/default.jpg",
  },
] as const;

const serviceRoutes = services.map((service) => ({
  path: `/services/${service.slug}`,
  title: `${service.name} in Accra`,
  description: service.longDescription,
  priority: 0.9,
  changeFrequency: "weekly" as const,
  image: service.image,
}));

export const publicRoutes = [...staticPublicRoutes, ...serviceRoutes];
