"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import {
  sendLeadNotification,
  sendLeadConfirmation,
  sendEnquiryNotification,
  sendNewsletterNotification,
  sendNewsletterConfirmation,
} from "@/lib/email";
import {
  contactSchema,
  quoteSchema,
  newsletterSchema,
  promoSchema,
} from "@/lib/validations";
import { PROMO_LEAD_TAG, isPromoOpen } from "@/lib/promo";
import { checkFormRateLimit } from "@/lib/rate-limit";
import {
  issueConversionToken,
  redeemConversionToken,
} from "@/lib/conversion-token";

export interface ActionResult {
  ok: boolean;
  message: string;
  errors?: Record<string, string[]>;
  /** Set when a promo submission arrives after the promotion ended or was switched off. */
  ended?: boolean;
  /** Present only after a genuine successful quote submission (not honeypot). */
  conversionToken?: string;
}

function phoneFallbackMessage(): string {
  return (
    "Something went wrong on our side. Please call us on " +
    (process.env.NEXT_PUBLIC_COMPANY_PHONE || "0203412477") +
    " and we'll help right away."
  );
}

/** True on Vercel or NODE_ENV=production — lead storage is required for success. */
function isProductionRuntime(): boolean {
  return (
    process.env.VERCEL === "1" || process.env.NODE_ENV === "production"
  );
}

/**
 * Resolve Promise.allSettled email results to actual send booleans.
 * A fulfilled promise with value `false` means the send soft-failed.
 */
function emailActuallySent(
  results: PromiseSettledResult<boolean>[],
): boolean {
  return results.some(
    (r) => r.status === "fulfilled" && r.value === true,
  );
}

/**
 * Send the customer confirmation only once the submission is reported as a
 * success, so nobody is told "we've received your request" by email while the
 * page shows an error. Never throws.
 */
async function confirmToSubmitter(
  tag: string,
  data: Parameters<typeof sendLeadConfirmation>[0],
): Promise<void> {
  try {
    const sent = await sendLeadConfirmation(data);
    if (!sent) console.error(`[${tag}] Confirmation email send returned false`);
  } catch (error) {
    console.error(`[${tag}] Confirmation email failed:`, error);
  }
}

/** Handle a full quote / lead request (multi-step form). */
export async function submitQuote(
  raw: Record<string, unknown>,
): Promise<ActionResult> {
  try {
    return await handleQuote(raw);
  } catch (error) {
    console.error("[submitQuote] Unhandled error:", error);
    return { ok: false, message: phoneFallbackMessage() };
  }
}

async function handleQuote(
  raw: Record<string, unknown>,
): Promise<ActionResult> {
  if (!(await checkFormRateLimit("quote"))) {
    return {
      ok: false,
      message:
        "You've sent a few requests very quickly. Please try again in a minute.",
    };
  }

  const parsed = quoteSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please review the highlighted fields and try again.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  // Honeypot — silent accept, NO conversion token (must not fire ad Lead events).
  if (parsed.data.company.trim()) {
    return { ok: true, message: "Thank you." };
  }

  const data = parsed.data;

  try {
    const supabase = createAdminClient();
    let stored = false;

    if (supabase) {
      const { error } = await supabase.from("leads").insert({
        name: data.name,
        email: data.email,
        phone: data.phone,
        service_interest: data.services,
        property_type: data.propertyType,
        property_size: data.propertySize || null,
        message: data.message || null,
        source: "website",
        status: data.inspectionDate ? "inspection_scheduled" : "new",
        inspection_date: data.inspectionDate || null,
        inspection_time: data.inspectionTime || null,
      });
      if (error) {
        console.error("[submitQuote] Supabase insert failed:", error.message);
        stored = false;
      } else {
        stored = true;
      }
    }

    const emailResults = await Promise.allSettled([
      sendLeadNotification({
        name: data.name,
        email: data.email,
        phone: data.phone,
        propertyType: data.propertyType,
        propertySize: data.propertySize || undefined,
        services: data.services,
        message: data.message || undefined,
        inspectionDate: data.inspectionDate || undefined,
        inspectionTime: data.inspectionTime || undefined,
        source: "website",
      }),
    ]);

    for (const result of emailResults) {
      if (result.status === "rejected") {
        console.error("[submitQuote] Email promise rejected:", result.reason);
      } else if (result.value === false) {
        console.error("[submitQuote] Email send returned false");
      }
    }

    const emailed = emailActuallySent(emailResults);

    if (stored && !emailed) {
      console.error(
        "[submitQuote] Lead stored but team notification email failed",
      );
    }
    if (!stored && emailed) {
      console.error(
        "[submitQuote] CRITICAL: email delivered but Supabase lead storage failed or skipped — no CRM row, no conversion token",
      );
    }

    // Production / Vercel: a quote is only successful when the lead is persisted.
    // Email-only fallback must not show success or fire paid Lead events.
    // Local/dev may still acknowledge when email arrives so preview keeps working.
    if (!stored) {
      if (isProductionRuntime() || !emailed) {
        return { ok: false, message: phoneFallbackMessage() };
      }
      await confirmToSubmitter("submitQuote", data);
      return {
        ok: true,
        message:
          "Your request has been received. Our team will contact you shortly to confirm your free site inspection.",
      };
    }

    await confirmToSubmitter("submitQuote", data);

    let conversionToken: string | undefined;
    try {
      conversionToken = await issueConversionToken();
    } catch (error) {
      // The lead is stored — never turn that into an error for the visitor.
      console.error("[submitQuote] Conversion token issue failed:", error);
    }

    return {
      ok: true,
      message:
        "Your request has been received. Our team will contact you shortly to confirm your free site inspection.",
      conversionToken,
    };
  } catch (error) {
    console.error("[submitQuote] Unexpected error:", error);
    return { ok: false, message: phoneFallbackMessage() };
  }
}

/**
 * Redeem a one-time quote conversion token before firing GA4/Meta Lead.
 * Safe to call repeatedly — returns ok:false after first successful redeem.
 */
export async function redeemQuoteConversionToken(
  token: string,
): Promise<{ ok: boolean }> {
  if (!token || typeof token !== "string" || token.length > 256) {
    return { ok: false };
  }

  try {
    const ok = await redeemConversionToken(token);
    return { ok };
  } catch (error) {
    console.error("[redeemQuoteConversionToken] error:", error);
    return { ok: false };
  }
}

/** Handle a general contact-form enquiry. */
export async function submitEnquiry(
  raw: Record<string, unknown>,
): Promise<ActionResult> {
  try {
    return await handleEnquiry(raw);
  } catch (error) {
    console.error("[submitEnquiry] Unhandled error:", error);
    return { ok: false, message: phoneFallbackMessage() };
  }
}

async function handleEnquiry(
  raw: Record<string, unknown>,
): Promise<ActionResult> {
  if (!(await checkFormRateLimit("enquiry"))) {
    return {
      ok: false,
      message:
        "You've sent a few messages very quickly. Please try again in a minute.",
    };
  }

  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please review the highlighted fields and try again.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  if (parsed.data.company.trim()) {
    return { ok: true, message: "Thank you." };
  }

  const data = parsed.data;

  try {
    const supabase = createAdminClient();
    let stored = false;

    if (supabase) {
      const { error } = await supabase.from("enquiries").insert({
        name: data.name,
        email: data.email,
        phone: data.phone,
        subject: data.subject || null,
        message: data.message,
        status: "new",
      });
      if (error) {
        console.error("[submitEnquiry] Supabase insert failed:", error.message);
        stored = false;
      } else {
        stored = true;
      }
    }

    const emailResults = await Promise.allSettled([
      sendEnquiryNotification({
        name: data.name,
        email: data.email,
        phone: data.phone,
        subject: data.subject || undefined,
        message: data.message,
      }),
    ]);

    for (const result of emailResults) {
      if (result.status === "rejected") {
        console.error("[submitEnquiry] Email promise rejected:", result.reason);
      } else if (result.value === false) {
        console.error("[submitEnquiry] Email send returned false");
      }
    }

    const emailed = emailActuallySent(emailResults);

    if (stored && !emailed) {
      console.error(
        "[submitEnquiry] Enquiry stored but email notification failed",
      );
    }
    if (!stored && emailed) {
      console.error(
        "[submitEnquiry] CRITICAL: email delivered but Supabase storage failed or skipped",
      );
    }

    if (!stored) {
      if (isProductionRuntime() || !emailed) {
        return { ok: false, message: phoneFallbackMessage() };
      }
    }

    await confirmToSubmitter("submitEnquiry", data);

    return {
      ok: true,
      message:
        "Thank you for reaching out! We've received your message and will get back to you shortly.",
    };
  } catch (error) {
    console.error("[submitEnquiry] Unexpected error:", error);
    return { ok: false, message: phoneFallbackMessage() };
  }
}

/** Handle a newsletter signup — stored as an enquiry-style lead source. */
export async function submitNewsletter(
  raw: Record<string, unknown>,
): Promise<ActionResult> {
  try {
    return await handleNewsletter(raw);
  } catch (error) {
    console.error("[submitNewsletter] Unhandled error:", error);
    return { ok: false, message: "Please try again in a moment." };
  }
}

async function handleNewsletter(
  raw: Record<string, unknown>,
): Promise<ActionResult> {
  if (!(await checkFormRateLimit("newsletter"))) {
    return {
      ok: false,
      message:
        "You've sent a few requests very quickly. Please try again in a minute.",
    };
  }

  const parsed = newsletterSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: "Please enter a valid email address." };
  }
  if (parsed.data.company.trim()) {
    return { ok: true, message: "Thank you." };
  }

  try {
    const supabase = createAdminClient();
    let stored = false;

    if (supabase) {
      const { error } = await supabase.from("enquiries").insert({
        name: "Newsletter Subscriber",
        email: parsed.data.email,
        subject: "Newsletter signup",
        message: "Requested to receive security tips and offers.",
        status: "new",
      });
      if (error) {
        console.error("[submitNewsletter] insert failed:", error.message);
        stored = false;
      } else {
        stored = true;
      }
    }

    const emailResults = await Promise.allSettled([
      sendNewsletterNotification(parsed.data.email),
      sendNewsletterConfirmation(parsed.data.email),
    ]);

    const emailed = emailActuallySent(emailResults);

    if (!stored && !emailed) {
      return { ok: false, message: "Please try again in a moment." };
    }

    if (stored && !emailed) {
      console.error(
        "[submitNewsletter] Signup stored but email notification failed",
      );
    }

    return { ok: true, message: "You're subscribed. Welcome aboard!" };
  } catch (error) {
    console.error("[submitNewsletter] error:", error);
    return { ok: false, message: "Please try again in a moment." };
  }
}

/**
 * Handle a submission from the /promo 30% off form.
 *
 * Uses the same pipeline as the quote form: Upstash rate limit, Zod
 * validation, honeypot, service-role insert into leads, team alert and
 * customer confirmation emails. No schema change: leads.source stays
 * 'website' (leads_source_check only allows website, referral, walk_in,
 * call, whatsapp, social_media), and the promo tag is written at the start
 * of leads.message.
 */
export async function submitPromo(
  raw: Record<string, unknown>,
): Promise<ActionResult> {
  try {
    return await handlePromo(raw);
  } catch (error) {
    console.error("[submitPromo] Unhandled error:", error);
    return { ok: false, message: phoneFallbackMessage() };
  }
}

async function handlePromo(
  raw: Record<string, unknown>,
): Promise<ActionResult> {
  if (!isPromoOpen()) {
    return {
      ok: false,
      ended: true,
      message:
        "This 30% off promotion has ended. You can still request a quote on our quote page.",
    };
  }

  if (!(await checkFormRateLimit("quote"))) {
    return {
      ok: false,
      message:
        "You've sent a few requests very quickly. Please try again in a minute.",
    };
  }

  const parsed = promoSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please review the highlighted fields and try again.",
      errors: parsed.error.flatten().fieldErrors,
    };
  }

  // Honeypot — silent accept, nothing stored or emailed.
  if (parsed.data.company.trim()) {
    return { ok: true, message: "Thank you." };
  }

  const data = parsed.data;
  const location = data.location?.trim() || "";
  const details = data.message?.trim() || "";
  const tag = PROMO_LEAD_TAG + " | " + data.clientType + "]";
  const message = [tag, location ? "Site location: " + location : "", details]
    .filter(Boolean)
    .join("\n");

  const lead = {
    name: data.name,
    email: data.email,
    phone: data.phone,
    services: [...data.services],
    message,
  };

  try {
    const supabase = createAdminClient();
    let stored = false;

    if (supabase) {
      const { error } = await supabase.from("leads").insert({
        name: lead.name,
        email: lead.email,
        phone: lead.phone,
        service_interest: lead.services,
        property_type: null,
        property_size: null,
        message,
        source: "website",
        status: "new",
      });
      if (error) {
        console.error("[submitPromo] Supabase insert failed:", error.message);
      } else {
        stored = true;
      }
    }

    const emailResults = await Promise.allSettled([
      sendLeadNotification({
        name: lead.name,
        email: lead.email,
        phone: lead.phone,
        services: lead.services,
        message,
        source: "website",
        isPromo: true,
        clientType: data.clientType,
      }),
    ]);

    for (const result of emailResults) {
      if (result.status === "rejected") {
        console.error("[submitPromo] Email promise rejected:", result.reason);
      } else if (result.value === false) {
        console.error("[submitPromo] Email send returned false");
      }
    }

    const emailed = emailActuallySent(emailResults);

    if (stored && !emailed) {
      console.error("[submitPromo] Lead stored but team notification email failed");
    }
    if (!stored && emailed) {
      console.error(
        "[submitPromo] CRITICAL: email delivered but Supabase lead storage failed or skipped",
      );
    }

    if (!stored && (isProductionRuntime() || !emailed)) {
      return { ok: false, message: phoneFallbackMessage() };
    }

    // Customer summary: their own details, without the internal promo tag.
    await confirmToSubmitter("submitPromo", {
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      services: lead.services,
      message:
        [
          "30% off promo request — " + data.clientType,
          location ? "Site location: " + location : "",
          details,
        ]
          .filter(Boolean)
          .join("\n") || undefined,
    });

    return {
      ok: true,
      message:
        "We've received your 30% off promo request and sent a confirmation to your email. Our team will contact you shortly.",
    };
  } catch (error) {
    console.error("[submitPromo] Unexpected error:", error);
    return { ok: false, message: phoneFallbackMessage() };
  }
}
