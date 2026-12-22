import { siteConfig } from "@/lib/site";

/**
 * Brite MJ Technologies — email templates (pure functions, no sending).
 *
 * Every function returns { subject, html, text }. Sending lives in
 * src/lib/email.ts, so these can be rendered for previews without any
 * email provider.
 *
 * Design notes
 *  - Table layout, inline CSS, max width 600px, web-safe font stack. No SVG.
 *  - Brand colours come from tailwind.config.ts (brand-*, accent-*) and
 *    globals.css (--brand, --brand-dark, --accent).
 *  - Dark mode: light design whose dark surfaces are explicit (header band,
 *    buttons), so Gmail's automatic inversion keeps them; plus an
 *    `@media (prefers-color-scheme: dark)` block for clients that honour it.
 *    Light text is only ever placed on an explicit dark background.
 *  - Every piece of user input goes through esc() before it reaches HTML.
 */

// ---------------------------------------------------------------------------
// Brand tokens (tailwind.config.ts / globals.css)
// ---------------------------------------------------------------------------
const C = {
  navyDark: "#0A2540", // brand-950, --brand-dark
  navy: "#1E3A5F", // brand DEFAULT / brand-700, --brand
  navy600: "#2F4D7A", // brand-600
  navy300: "#8AA7CD", // brand-300
  navy200: "#B6C9E1", // brand-200
  navy100: "#DAE4F0", // brand-100
  navy50: "#F0F4F9", // brand-50
  ink: "#132540", // brand-900
  muted: "#52627A",
  accent: "#E63946", // accent DEFAULT, --accent
  accentInk: "#D62839", // accent-ink (AA on white)
  page: "#EEF2F7",
  white: "#FFFFFF",
} as const;

const FONT =
  "'Segoe UI',Roboto,'Helvetica Neue',Helvetica,Arial,sans-serif";

/** Cropped PNG of the brand mark (hosted from /public so it works in email). */
export const EMAIL_LOGO_PATH = "/images/email/mj-mark-email.png";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
export function esc(value: string | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escape, then keep the sender's line breaks. */
function escMultiline(value: string): string {
  return esc(value).replace(/\r\n|\r|\n/g, "<br/>");
}

/** Single-line, header-safe text (subjects). */
function oneLine(value: string, max = 90): string {
  const v = value.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
  return v.length > max ? v.slice(0, max - 1).trimEnd() + "…" : v;
}

function clean(value?: string | null): string {
  return (value ?? "").trim();
}

/** "15 Dec 2026, 05:17" in Africa/Accra (GMT, no daylight saving). */
export function formatAccra(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Accra",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return get("day") + " " + get("month") + " " + get("year") + ", " + get("hour") + ":" + get("minute");
}

/** "2026-12-18" -> "18 Dec 2026"; anything else is returned unchanged. */
function prettyDate(value?: string | null): string {
  const v = clean(value);
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return v;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(d.getTime())) return v;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(d);
}

/**
 * Normalise a phone number to the international digits wa.me expects.
 * "0203412477" -> "233203412477", "+233 20 341 2477" -> "233203412477".
 * Returns null when the number does not look usable.
 */
export function toWhatsAppNumber(raw: string | null | undefined): string | null {
  let d = clean(raw).replace(/[^\d+]/g, "");
  if (!d) return null;
  d = d.replace(/\+/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("233")) d = d;
  else if (d.startsWith("0")) d = "233" + d.slice(1);
  else if (d.length === 9) d = "233" + d;
  return d.length >= 10 && d.length <= 15 ? d : null;
}

function telHref(waNumber: string): string {
  return "tel:+" + waNumber;
}

function mailtoHref(email: string, subject?: string): string {
  const base = "mailto:" + encodeURIComponent(email).replace(/%40/g, "@");
  return subject ? base + "?subject=" + encodeURIComponent(subject) : base;
}

function plainHost(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------
type Field = { label: string; value?: string | null; href?: string; multiline?: boolean };

function detailsTable(title: string, fields: Field[]): string {
  const rows = fields.filter((f) => clean(f.value));
  if (!rows.length) return "";
  const body = rows
    .map((f, i) => {
      const value = f.multiline ? escMultiline(clean(f.value)) : esc(clean(f.value));
      const cell = f.href
        ? '<a href="' + esc(f.href) + '" class="t-link" style="color:' + C.navy + ';text-decoration:underline;">' + value + "</a>"
        : value;
      const border = i === rows.length - 1 ? "" : "border-bottom:1px solid " + C.navy100 + ";";
      return (
        "<tr>" +
        '<td class="bg-label bd t-muted lbl" width="128" valign="top" bgcolor="' + C.navy50 + '" style="width:128px;padding:11px 14px;background-color:' + C.navy50 + ";" + border + "font-family:" + FONT + ";font-size:11px;line-height:16px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:" + C.navy600 + ';">' + esc(f.label) + "</td>" +
        '<td class="bd t-ink" valign="top" style="padding:11px 14px;' + border + "font-family:" + FONT + ";font-size:14px;line-height:21px;color:" + C.ink + ';word-break:break-word;">' + cell + "</td>" +
        "</tr>"
      );
    })
    .join("");
  return (
    '<p class="t-kicker" style="margin:26px 0 8px;font-family:' + FONT + ";font-size:11px;line-height:16px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:" + C.accentInk + ';">' + esc(title) + "</p>" +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bd" style="width:100%;border:1px solid ' + C.navy100 + ';border-collapse:separate;border-spacing:0;">' +
    body +
    "</table>"
  );
}

type Button = { label: string; href: string; kind: "primary" | "accent" | "ghost" };

function buttons(items: Button[]): string {
  const cells = items
    .map((b, i) => {
      const gap = i === items.length - 1 ? "" : "padding-right:10px;";
      const common = "font-family:" + FONT + ";font-size:14px;line-height:20px;font-weight:700;text-decoration:none;display:block;padding:13px 20px;text-align:center;";
      let inner: string;
      if (b.kind === "ghost") {
        inner =
          '<td class="btn-ghost-td bd" align="center" bgcolor="' + C.white + '" style="background-color:' + C.white + ";border:2px solid " + C.navy + ';">' +
          '<a href="' + esc(b.href) + '" class="btn-ghost" style="' + common + "color:" + C.navy + ';">' + esc(b.label) + "</a></td>";
      } else {
        const bg = b.kind === "accent" ? C.accentInk : C.navy;
        inner =
          '<td class="btn-fill" align="center" bgcolor="' + bg + '" style="background-color:' + bg + ";border:2px solid " + bg + ';">' +
          '<a href="' + esc(b.href) + '" style="' + common + "color:" + C.white + ';">' + esc(b.label) + "</a></td>";
      }
      return (
        '<td class="btn-cell" valign="top" style="' + gap + '"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr>' + inner + "</tr></table></td>"
      );
    })
    .join("");
  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0;"><tr>' + cells + "</tr></table>"
  );
}

function h1(text: string): string {
  return '<h1 class="t-ink" style="margin:6px 0 0;font-family:' + FONT + ";font-size:26px;line-height:32px;font-weight:700;letter-spacing:-0.01em;color:" + C.ink + ';">' + text + "</h1>";
}

function kicker(text: string): string {
  return '<p class="t-kicker" style="margin:0;font-family:' + FONT + ";font-size:12px;line-height:16px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:" + C.accentInk + ';">' + esc(text) + "</p>";
}

function para(html: string, extra = ""): string {
  return '<p class="t-ink" style="margin:14px 0 0;font-family:' + FONT + ";font-size:15px;line-height:24px;color:" + C.ink + ";" + extra + '">' + html + "</p>";
}

/** Ops-ticket reference strip (internal alerts). */
function refStrip(kind: string, when: string, source: string): string {
  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 0;"><tr>' +
    '<td width="4" bgcolor="' + C.accent + '" style="width:4px;background-color:' + C.accent + ';font-size:0;line-height:0;">&nbsp;</td>' +
    '<td class="bg-panel t-muted" bgcolor="' + C.navy50 + '" style="padding:12px 16px;background-color:' + C.navy50 + ";font-family:" + FONT + ";font-size:13px;line-height:20px;color:" + C.muted + ';">' +
    '<strong class="t-ink" style="color:' + C.ink + ';">' + esc(kind) + "</strong>" +
    "<br/>Received " + esc(when) + " (Accra, GMT) &middot; " + esc(source) +
    "</td></tr></table>"
  );
}

function header(): string {
  const logoUrl = siteConfig.url + EMAIL_LOGO_PATH;
  return (
    '<tr><td class="px" bgcolor="' + C.navyDark + '" style="background-color:' + C.navyDark + ';padding:22px 32px;">' +
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>' +
    '<td valign="middle" style="padding-right:14px;"><img src="' + esc(logoUrl) + '" width="54" height="60" alt="Brite MJ Technologies" style="display:block;width:54px;height:60px;border:1px solid ' + C.navy600 + ';-ms-interpolation-mode:bicubic;" /></td>' +
    '<td valign="middle">' +
    '<div style="font-family:' + FONT + ";font-size:20px;line-height:22px;font-weight:700;letter-spacing:0.04em;color:" + C.white + ';">BRITE MJ</div>' +
    '<div style="margin-top:5px;font-family:' + FONT + ";font-size:10px;line-height:12px;font-weight:600;letter-spacing:0.28em;text-transform:uppercase;color:" + C.navy300 + ';">Technologies</div>' +
    "</td></tr></table></td></tr>" +
    '<tr><td height="4" bgcolor="' + C.accent + '" style="height:4px;background-color:' + C.accent + ';font-size:0;line-height:0;">&nbsp;</td></tr>'
  );
}

function socialLinks(): string {
  const items: [string, string][] = [
    ["Facebook", siteConfig.social.facebook],
    ["Instagram", siteConfig.social.instagram],
    ["TikTok", siteConfig.social.tiktok],
    ["LinkedIn", siteConfig.social.linkedin],
  ];
  return items
    .filter(([, url]) => Boolean(url))
    .map(([label, url]) => '<a href="' + esc(url) + '" class="t-link" style="color:' + C.navy + ';text-decoration:underline;">' + label + "</a>")
    .join(" &nbsp;&middot;&nbsp; ");
}

function footer(kind: "customer" | "internal", note: string): string {
  const small = "font-family:" + FONT + ";font-size:12px;line-height:19px;color:" + C.muted + ";";
  const contact =
    kind === "customer"
      ? '<p class="t-muted" style="margin:0 0 4px;' + small + '"><strong class="t-ink" style="color:' + C.ink + ';">Brite MJ Technologies</strong><br/>' + esc(siteConfig.address.full) + "<br/>" +
        '<a href="' + telHref(toWhatsAppNumber(siteConfig.contact.phone) ?? "") + '" class="t-link" style="color:' + C.navy + ';text-decoration:none;">' + esc(siteConfig.contact.phone) + "</a> &middot; " +
        '<a href="' + telHref(toWhatsAppNumber(siteConfig.contact.phoneAlt) ?? "") + '" class="t-link" style="color:' + C.navy + ';text-decoration:none;">' + esc(siteConfig.contact.phoneAlt) + "</a> &middot; " +
        '<a href="mailto:' + esc(siteConfig.contact.email) + '" class="t-link" style="color:' + C.navy + ';text-decoration:none;">' + esc(siteConfig.contact.email) + "</a></p>" +
        '<p class="t-muted" style="margin:10px 0 0;' + small + '"><a href="' + esc(siteConfig.url) + '" class="t-link" style="color:' + C.accentInk + ';font-weight:700;text-decoration:none;">' + esc(plainHost(siteConfig.url)) + "</a></p>" +
        '<p class="t-muted" style="margin:10px 0 0;' + small + '">' + socialLinks() + "</p>"
      : '<p class="t-muted" style="margin:0;' + small + '"><strong class="t-ink" style="color:' + C.ink + ';">Brite MJ Technologies</strong> &middot; internal notification<br/>' +
        '<a href="' + esc(siteConfig.url) + '" class="t-link" style="color:' + C.accentInk + ';font-weight:700;text-decoration:none;">' + esc(plainHost(siteConfig.url)) + "</a></p>";
  return (
    '<tr><td class="px bg-foot bd" bgcolor="' + C.navy50 + '" style="padding:24px 32px 26px;background-color:' + C.navy50 + ";border-top:1px solid " + C.navy100 + ';">' +
    contact +
    '<p class="t-muted" style="margin:14px 0 0;' + small + 'font-size:11px;line-height:17px;">' + esc(note) + "</p>" +
    "</td></tr>"
  );
}

const DARK_CSS = String.raw`
    :root { color-scheme: light dark; supported-color-schemes: light dark; }
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    @media only screen and (max-width: 620px) {
      .container { width: 100% !important; max-width: 100% !important; }
      .px { padding-left: 20px !important; padding-right: 20px !important; }
      .btn-cell { display: block !important; width: 100% !important; padding: 0 0 10px 0 !important; }
      .lbl { width: 84px !important; padding-left: 10px !important; padding-right: 8px !important; }
      .outer { padding: 0 !important; }
    }
    @media (prefers-color-scheme: dark) {
      .bg-page { background-color: #0B1626 !important; }
      .bg-card { background-color: #101C2E !important; }
      .bg-panel, .bg-label, .bg-foot { background-color: #16263C !important; }
      .t-ink { color: #E8EEF7 !important; }
      .t-muted { color: #A6B8CF !important; }
      .t-link { color: #9DB9E0 !important; }
      .t-kicker { color: #F26B76 !important; }
      .bd { border-color: #26405F !important; }
      .btn-fill { background-color: #2F4D7A !important; border-color: #2F4D7A !important; }
      .btn-ghost-td { background-color: #101C2E !important; border-color: #5A80B3 !important; }
      .btn-ghost { color: #E8EEF7 !important; }
      .step-num { background-color: #2F4D7A !important; }
    }
  `;

function wrap(opts: { title: string; preheader: string; body: string; footer: string }): string {
  return (
    '<!DOCTYPE html><html lang="en" xmlns="http://www.w3.org/1999/xhtml"><head>' +
    '<meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>' +
    '<meta http-equiv="X-UA-Compatible" content="IE=edge"/>' +
    '<meta name="color-scheme" content="light dark"/><meta name="supported-color-schemes" content="light dark"/>' +
    "<title>" + esc(opts.title) + "</title><style>" + DARK_CSS + "</style></head>" +
    '<body class="bg-page" style="margin:0;padding:0;background-color:' + C.page + ';">' +
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:' + C.page + ';">' + esc(opts.preheader) + "&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>" +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg-page" bgcolor="' + C.page + '" style="background-color:' + C.page + ';"><tr><td align="center" class="outer" style="padding:28px 12px;">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="container bd" style="width:600px;max-width:600px;border:1px solid ' + C.navy100 + ';">' +
    header() +
    '<tr><td class="px bg-card" bgcolor="' + C.white + '" style="padding:34px 32px 36px;background-color:' + C.white + ';">' + opts.body + "</td></tr>" +
    opts.footer +
    "</table></td></tr></table></body></html>"
  );
}

function textBlock(lines: (string | null | undefined | false)[]): string {
  return lines.filter((l) => l !== null && l !== undefined && l !== false).join("\n");
}

function textFields(fields: Field[]): string[] {
  return fields.filter((f) => clean(f.value)).map((f) => f.label + ": " + clean(f.value));
}

// ---------------------------------------------------------------------------
// Internal alerts
// ---------------------------------------------------------------------------
export interface LeadEmailData {
  name: string;
  email: string;
  phone: string;
  propertyType?: string;
  propertySize?: string;
  services?: string[];
  message?: string;
  inspectionDate?: string;
  inspectionTime?: string;
  source: string;
  /** Set for submissions from the /promo 30% off form. */
  isPromo?: boolean;
  /** "New client" or "Existing client" (promo submissions only). */
  clientType?: string;
}

function contactActions(name: string, email: string, phone: string | undefined, followUpSubject: string): { buttons: Button[]; wa: string | null } {
  const wa = toWhatsAppNumber(phone);
  const items: Button[] = [{ label: "Reply to customer", href: mailtoHref(email, followUpSubject), kind: "primary" }];
  if (wa) {
    items.push({ label: "Call " + clean(phone), href: telHref(wa), kind: "ghost" });
    const msg = "Hello " + clean(name).split(/\s+/)[0] + ", this is Brite MJ Technologies following up on your request.";
    items.push({ label: "WhatsApp", href: "https://wa.me/" + wa + "?text=" + encodeURIComponent(msg), kind: "ghost" });
  }
  return { buttons: items, wa };
}

export function buildLeadNotification(data: LeadEmailData, now: Date = new Date()): RenderedEmail {
  const when = formatAccra(now);
  const services = (data.services ?? []).filter(Boolean);
  const firstService = services[0] ?? "General enquiry";
  const more = services.length > 1 ? " (+" + (services.length - 1) + " more)" : "";
  const isPromo = data.isPromo === true;
  const subject = isPromo
    ? oneLine("[30% OFF PROMO] New 30% Off Promo Request — " + firstService + more + " — " + data.name, 120)
    : oneLine("New Quote Request — " + firstService + more + " — " + data.name, 120);
  const inspection = [prettyDate(data.inspectionDate), clean(data.inspectionTime)].filter(Boolean).join(" at ");
  const { buttons: btns } = contactActions(data.name, data.email, data.phone, "Your request to Brite MJ Technologies");
  const adminUrl = siteConfig.url + "/admin/leads";

  const contactFields: Field[] = [
    { label: "Name", value: data.name },
    { label: "Email", value: data.email, href: mailtoHref(data.email) },
    { label: "Phone", value: data.phone, href: toWhatsAppNumber(data.phone) ? telHref(toWhatsAppNumber(data.phone) as string) : undefined },
  ];
  const promoBadge = isPromo
    ? '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0 0;"><tr>' +
      '<td bgcolor="#E63946" style="background-color:#E63946;padding:8px 14px;font-family:' + FONT + ';font-size:13px;line-height:18px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#FFFFFF;">30% OFF PROMO &middot; Valid until 31 Jan 2027' +
      (clean(data.clientType) ? " &middot; " + esc(clean(data.clientType)) : "") +
      "</td></tr></table>"
    : "";

  const requestFields: Field[] = [
    ...(isPromo
      ? [
          { label: "Promotion", value: "30% off full packages (equipment + installation) — valid until 31 Jan 2027" },
          { label: "Client type", value: data.clientType },
          { label: "Site location", value: data.propertySize },
        ]
      : []),
    { label: "Property type", value: data.propertyType },
    { label: "Size / scope", value: isPromo ? undefined : data.propertySize },
    { label: "Services", value: services.join(", ") },
    { label: "Preferred visit", value: inspection },
    { label: "Source", value: isPromo ? "Website promo form (/promo)" : data.source ? data.source.charAt(0).toUpperCase() + data.source.slice(1) : data.source },
  ];
  const messageFields: Field[] = [{ label: "Message", value: data.message, multiline: true }];

  const body =
    kicker(isPromo ? "New 30% off promo request" : "New quote request") +
    h1(esc(data.name)) +
    promoBadge +
    (isPromo
      ? refStrip("30% off promo request" + (services.length ? " · " + firstService + more : ""), when, "Website promo form")
      : refStrip("Quote request" + (services.length ? " · " + firstService + more : ""), when, "Website quote form")) +
    detailsTable("Contact", contactFields) +
    detailsTable("Property & request", requestFields) +
    detailsTable("Customer message", messageFields) +
    buttons(btns) +
    '<p class="t-muted" style="margin:18px 0 0;font-family:' + FONT + ";font-size:13px;line-height:20px;color:" + C.muted + ';">' +
    '<a href="' + esc(adminUrl) + '" class="t-link" style="color:' + C.navy + ';font-weight:700;text-decoration:underline;">Open Leads in the admin area</a> &middot; sign-in required.</p>';

  const html = wrap({
    title: subject,
    preheader: (isPromo ? "30% OFF PROMO request from " : "Quote request from ") + clean(data.name) + (services.length ? " — " + firstService : "") + ". Reply, call or WhatsApp from this email.",
    body,
    footer: footer("internal", isPromo ? "Automatic notification from the website promo form. Replying to this email replies directly to the customer." : "Automatic notification from the website quote form. Replying to this email replies directly to the customer."),
  });

  const text = textBlock([
    isPromo ? "NEW 30% OFF PROMO REQUEST" : "NEW QUOTE REQUEST",
    isPromo ? "30% OFF PROMO · Valid until 31 Jan 2027" + (clean(data.clientType) ? " · " + clean(data.clientType) : "") : false,
    isPromo ? "Received " + when + " (Accra, GMT) · Website promo form" : "Received " + when + " (Accra, GMT) · Website quote form",
    "",
    "CONTACT",
    ...textFields(contactFields),
    "",
    "PROPERTY & REQUEST",
    ...textFields(requestFields),
    clean(data.message) ? "" : false,
    clean(data.message) ? "MESSAGE" : false,
    clean(data.message) ? clean(data.message) : false,
    "",
    "ACTIONS",
    "Reply: " + mailtoHref(data.email, "Your request to Brite MJ Technologies"),
    toWhatsAppNumber(data.phone) ? "Call: " + telHref(toWhatsAppNumber(data.phone) as string) : false,
    toWhatsAppNumber(data.phone) ? "WhatsApp: https://wa.me/" + toWhatsAppNumber(data.phone) : false,
    "Admin: " + adminUrl,
  ]);
  return { subject, html, text };
}

export interface EnquiryEmailData {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
}

export function buildEnquiryNotification(data: EnquiryEmailData, now: Date = new Date()): RenderedEmail {
  const when = formatAccra(now);
  const topic = clean(data.subject) || "General enquiry";
  const subject = oneLine("New Contact Enquiry — " + topic + " — " + data.name, 120);
  const { buttons: btns } = contactActions(data.name, data.email, data.phone, "Your message to Brite MJ Technologies");

  const contactFields: Field[] = [
    { label: "Name", value: data.name },
    { label: "Email", value: data.email, href: mailtoHref(data.email) },
    { label: "Phone", value: data.phone, href: toWhatsAppNumber(data.phone) ? telHref(toWhatsAppNumber(data.phone) as string) : undefined },
  ];
  const requestFields: Field[] = [{ label: "Subject", value: topic }];
  const messageFields: Field[] = [{ label: "Message", value: data.message, multiline: true }];

  const body =
    kicker("New contact enquiry") +
    h1(esc(data.name)) +
    refStrip("Contact enquiry · " + topic, when, "Website contact form") +
    detailsTable("Contact", contactFields) +
    detailsTable("Enquiry", requestFields) +
    detailsTable("Customer message", messageFields) +
    buttons(btns);

  const html = wrap({
    title: subject,
    preheader: "Contact enquiry from " + clean(data.name) + " — " + topic + ". Reply, call or WhatsApp from this email.",
    body,
    footer: footer("internal", "Automatic notification from the website contact form. Replying to this email replies directly to the customer."),
  });

  const wa = toWhatsAppNumber(data.phone);
  const text = textBlock([
    "NEW CONTACT ENQUIRY",
    "Received " + when + " (Accra, GMT) · Website contact form",
    "",
    "CONTACT",
    ...textFields(contactFields),
    "",
    "ENQUIRY",
    ...textFields(requestFields),
    "",
    "MESSAGE",
    clean(data.message),
    "",
    "ACTIONS",
    "Reply: " + mailtoHref(data.email, "Your message to Brite MJ Technologies"),
    wa ? "Call: " + telHref(wa) : false,
    wa ? "WhatsApp: https://wa.me/" + wa : false,
  ]);
  return { subject, html, text };
}

export function buildNewsletterNotification(email: string, now: Date = new Date()): RenderedEmail {
  const when = formatAccra(now);
  const subject = oneLine("New Newsletter Subscriber — " + email, 120);
  const fields: Field[] = [
    { label: "Email", value: email, href: mailtoHref(email) },
    { label: "Source", value: "Website newsletter form" },
  ];
  const body =
    kicker("New newsletter subscriber") +
    h1("Newsletter signup") +
    refStrip("Newsletter signup", when, "Website newsletter form") +
    detailsTable("Subscriber", fields) +
    buttons([{ label: "Email subscriber", href: mailtoHref(email), kind: "primary" }]);
  const html = wrap({
    title: subject,
    preheader: "New newsletter subscriber: " + email,
    body,
    footer: footer("internal", "Automatic notification from the website newsletter form."),
  });
  const text = textBlock(["NEW NEWSLETTER SUBSCRIBER", "Received " + when + " (Accra, GMT)", "", ...textFields(fields)]);
  return { subject, html, text };
}

export function buildTestEmail(fromAddress: string, now: Date = new Date()): RenderedEmail {
  const when = formatAccra(now);
  const subject = "Resend test — Brite MJ Technologies";
  const fields: Field[] = [
    { label: "Domain", value: "britemjtechnologies.com" },
    { label: "Sent from", value: fromAddress },
    { label: "Status", value: "Delivered. Lead and enquiry notifications are ready to send." },
  ];
  const body =
    kicker("System check") +
    h1("Email system is ready") +
    refStrip("Delivery test", when, "Admin settings") +
    para("This is a test message from the Brite MJ Technologies website. If you received it, lead and enquiry notifications are ready to send.") +
    detailsTable("Details", fields);
  const html = wrap({
    title: subject,
    preheader: "Test message from the Brite MJ Technologies website.",
    body,
    footer: footer("internal", "Sent from the admin email delivery check."),
  });
  const text = textBlock(["EMAIL SYSTEM IS READY", "Sent " + when + " (Accra, GMT)", "", ...textFields(fields)]);
  return { subject, html, text };
}

// ---------------------------------------------------------------------------
// Customer emails
// ---------------------------------------------------------------------------
export interface LeadConfirmationData {
  name: string;
  email: string;
  phone?: string | null;
  propertyType?: string | null;
  propertySize?: string | null;
  services?: string[] | null;
  message?: string | null;
  inspectionDate?: string | null;
  inspectionTime?: string | null;
  subject?: string | null;
}

function stepRow(n: number, title: string, text: string, last: boolean): string {
  return (
    "<tr>" +
    '<td width="44" valign="top" style="width:44px;padding:0 0 ' + (last ? "0" : "18px") + ';">' +
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="step-num" width="32" height="32" align="center" valign="middle" bgcolor="' + C.navy + '" style="width:32px;height:32px;background-color:' + C.navy + ";font-family:" + FONT + ";font-size:14px;line-height:32px;font-weight:700;color:" + C.white + ';">' + n + "</td></tr></table></td>" +
    '<td valign="top" style="padding:0 0 ' + (last ? "0" : "18px") + ';">' +
    '<div class="t-ink" style="font-family:' + FONT + ";font-size:15px;line-height:22px;font-weight:700;color:" + C.ink + ';">' + esc(title) + "</div>" +
    '<div class="t-muted" style="margin-top:2px;font-family:' + FONT + ";font-size:14px;line-height:21px;color:" + C.muted + ';">' + esc(text) + "</div></td></tr>"
  );
}

export function buildLeadConfirmation(data: LeadConfirmationData): RenderedEmail {
  const fullName = clean(data.name);
  const greeting = fullName ? "Hello " + fullName : "Hello";
  const subject = "We've received your request — Brite MJ Technologies";
  const services = (data.services ?? []).filter(Boolean);
  const inspection = [prettyDate(data.inspectionDate), clean(data.inspectionTime)].filter(Boolean).join(" at ");
  const summary: Field[] = [
    { label: "Name", value: fullName },
    { label: "Email", value: data.email },
    { label: "Phone", value: data.phone },
    { label: "Property type", value: data.propertyType },
    { label: "Size / scope", value: data.propertySize },
    { label: "Services", value: services.join(", ") },
    { label: "Subject", value: data.subject },
    { label: "Preferred visit", value: inspection },
    { label: "Your message", value: data.message, multiline: true },
  ];
  const hasDetail = summary.slice(2).some((f) => clean(f.value));
  const waMain = siteConfig.contact.whatsapp;

  const steps =
    '<p class="t-kicker" style="margin:30px 0 14px;font-family:' + FONT + ";font-size:11px;line-height:16px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:" + C.accentInk + ';">What happens next</p>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' +
    stepRow(1, "We have your request", "Your details are with the Brite MJ team.", false) +
    stepRow(2, "We call you", "Someone from the team will call soon to arrange your free site inspection.", false) +
    stepRow(3, "You receive a clear quote", "After the site visit, we send you a clear quote.", true) +
    "</table>";

  const help =
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:30px 0 0;"><tr>' +
    '<td width="4" bgcolor="' + C.accent + '" style="width:4px;background-color:' + C.accent + ';font-size:0;line-height:0;">&nbsp;</td>' +
    '<td class="bg-panel" bgcolor="' + C.navy50 + '" style="padding:18px 20px;background-color:' + C.navy50 + ';">' +
    '<div class="t-ink" style="font-family:' + FONT + ";font-size:15px;line-height:22px;font-weight:700;color:" + C.ink + ';">Need us sooner?</div>' +
    '<div class="t-muted" style="margin-top:4px;font-family:' + FONT + ";font-size:14px;line-height:23px;color:" + C.muted + ';">' +
    'Call <a href="' + telHref(toWhatsAppNumber(siteConfig.contact.phone) ?? "") + '" class="t-link" style="color:' + C.navy + ';font-weight:700;text-decoration:none;">' + esc(siteConfig.contact.phone) + "</a>" +
    ' or <a href="' + telHref(toWhatsAppNumber(siteConfig.contact.phoneAlt) ?? "") + '" class="t-link" style="color:' + C.navy + ';font-weight:700;text-decoration:none;">' + esc(siteConfig.contact.phoneAlt) + "</a>, " +
    'message us on <a href="https://wa.me/' + esc(waMain) + '" class="t-link" style="color:' + C.navy + ';font-weight:700;text-decoration:none;">WhatsApp</a>, or email ' +
    '<a href="mailto:' + esc(siteConfig.contact.email) + '" class="t-link" style="color:' + C.navy + ';font-weight:700;text-decoration:none;">' + esc(siteConfig.contact.email) + "</a>.</div>" +
    "</td></tr></table>";

  const body =
    kicker("Request received") +
    h1("Thank you for contacting Brite MJ Technologies") +
    para(esc(greeting) + ",", "margin-top:20px;font-weight:700;") +
    para("We have your request. Someone from our team will call you soon to arrange your <strong>free site inspection</strong> and send a clear quote.") +
    steps +
    (hasDetail ? detailsTable("Your request", summary) : "") +
    help +
    buttons([
      { label: "Call " + siteConfig.contact.phone, href: telHref(toWhatsAppNumber(siteConfig.contact.phone) ?? ""), kind: "primary" },
      { label: "WhatsApp us", href: "https://wa.me/" + waMain, kind: "ghost" },
    ]) +
    para("Warm regards,<br/><strong>The Brite MJ Technologies Team</strong>", "margin-top:28px;");

  const html = wrap({
    title: subject,
    preheader: "We have your request and will call soon to arrange your free site inspection.",
    body,
    footer: footer("customer", "You are receiving this email because a request was submitted on " + plainHost(siteConfig.url) + " using this email address."),
  });

  const text = textBlock([
    "BRITE MJ TECHNOLOGIES",
    "",
    greeting + ",",
    "",
    "Thank you for contacting Brite MJ Technologies. We have your request. Someone from our team will call you soon to arrange your free site inspection and send a clear quote.",
    "",
    "WHAT HAPPENS NEXT",
    "1. We have your request - your details are with the Brite MJ team.",
    "2. We call you - someone from the team will call soon to arrange your free site inspection.",
    "3. You receive a clear quote - after the site visit, we send you a clear quote.",
    hasDetail ? "" : false,
    hasDetail ? "YOUR REQUEST" : false,
    ...(hasDetail ? textFields(summary) : []),
    "",
    "NEED US SOONER?",
    "Call " + siteConfig.contact.phone + " or " + siteConfig.contact.phoneAlt,
    "WhatsApp: https://wa.me/" + waMain,
    "Email: " + siteConfig.contact.email,
    "",
    "Warm regards,",
    "The Brite MJ Technologies Team",
    "",
    "-- ",
    siteConfig.address.full,
    siteConfig.url,
    [["Facebook", siteConfig.social.facebook], ["Instagram", siteConfig.social.instagram], ["TikTok", siteConfig.social.tiktok], ["LinkedIn", siteConfig.social.linkedin]]
      .filter(([, u]) => Boolean(u))
      .map(([l, u]) => l + ": " + u)
      .join("\n"),
  ]);
  return { subject, html, text };
}

export function buildNewsletterConfirmation(): RenderedEmail {
  const subject = "You're subscribed — Brite MJ Technologies";
  const body =
    kicker("Subscription confirmed") +
    h1("You're subscribed") +
    para("Thanks for joining the Brite MJ Technologies list. We'll share practical security tips and occasional offers for homes and businesses in Accra.", "margin-top:20px;") +
    para("If you ever need protection for your property, you can book a free site inspection at any time.") +
    buttons([{ label: "Book a Free Site Inspection", href: siteConfig.url + "/quote", kind: "accent" }]) +
    para("Warm regards,<br/><strong>The Brite MJ Technologies Team</strong>", "margin-top:28px;");
  const html = wrap({
    title: subject,
    preheader: "Thanks for joining the Brite MJ Technologies list.",
    body,
    footer: footer("customer", "You are receiving this email because this address was subscribed on " + plainHost(siteConfig.url) + "."),
  });
  const text = textBlock([
    "BRITE MJ TECHNOLOGIES",
    "",
    "You're subscribed.",
    "",
    "Thanks for joining the Brite MJ Technologies list. We'll share practical security tips and occasional offers for homes and businesses in Accra.",
    "If you ever need protection for your property, you can book a free site inspection at any time:",
    siteConfig.url + "/quote",
    "",
    "Warm regards,",
    "The Brite MJ Technologies Team",
    "",
    "-- ",
    siteConfig.address.full,
    siteConfig.url,
  ]);
  return { subject, html, text };
}
