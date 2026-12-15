import { Resend } from "resend";
import {
  buildEnquiryNotification,
  buildLeadConfirmation,
  buildLeadNotification,
  buildNewsletterConfirmation,
  buildNewsletterNotification,
  buildTestEmail,
  type EnquiryEmailData,
  type LeadConfirmationData,
  type LeadEmailData,
} from "@/lib/email-templates";

/**
 * Transactional email via Resend on the verified
 * britemjtechnologies.com domain.
 *
 * Sends degrade gracefully: if Resend is missing or a send fails, we log and
 * continue so form submissions still succeed and leads are never lost.
 */

const resendApiKey = process.env.RESEND_API_KEY;
const fromEmail =
  process.env.RESEND_FROM_EMAIL ||
  "Brite MJ Technologies <noreply@britemjtechnologies.com>";
/** Public branded inbox used as Reply-To on outbound mail. */
const replyToEmail =
  process.env.RESEND_REPLY_TO ||
  process.env.COMPANY_EMAIL ||
  "info@britemjtechnologies.com";
/** Where new lead/enquiry alerts are delivered. */
const internalInbox =
  process.env.LEADS_NOTIFICATION_EMAIL ||
  process.env.COMPANY_EMAIL ||
  "leads@britemjtechnologies.com";

const resend = resendApiKey ? new Resend(resendApiKey) : null;

async function sendEmail(options: {
  to: string | string[];
  subject: string;
  html: string;
  /** Plain-text alternative. */
  text?: string;
  replyTo?: string;
}): Promise<boolean> {
  if (!resend) {
    console.warn("[email] Resend not configured — skipping send:", options.subject);
    return false;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: options.to,
      replyTo: options.replyTo || replyToEmail,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });

    if (error) {
      console.error("[email] Resend API error:", error);
      return false;
    }

    console.info("[email] Sent:", options.subject, data?.id ?? "");
    return true;
  } catch (error) {
    console.error("[email] Failed to send:", options.subject, error);
    return false;
  }
}

export function isEmailConfigured(): boolean {
  return Boolean(resendApiKey && fromEmail.includes("@"));
}

export function getEmailConfigSummary() {
  return {
    configured: isEmailConfigured(),
    from: fromEmail,
    replyTo: replyToEmail,
    inbox: internalInbox,
    domain: "britemjtechnologies.com",
  };
}

/** Notify the Brite MJ team about a new lead / quote request. */
export async function sendLeadNotification(data: LeadEmailData): Promise<boolean> {
  const email = buildLeadNotification(data);
  return sendEmail({ to: internalInbox, replyTo: data.email, ...email });
}

/** Send a branded confirmation to the person who submitted the form. */
export async function sendLeadConfirmation(
  data: LeadConfirmationData,
): Promise<boolean> {
  const email = buildLeadConfirmation(data);
  return sendEmail({ to: data.email, replyTo: replyToEmail, ...email });
}

/** Notify the team about a general enquiry (contact form). */
export async function sendEnquiryNotification(
  data: EnquiryEmailData,
): Promise<boolean> {
  const email = buildEnquiryNotification(data);
  return sendEmail({ to: internalInbox, replyTo: data.email, ...email });
}

/** Notify the team about a newsletter signup. */
export async function sendNewsletterNotification(email: string): Promise<boolean> {
  const message = buildNewsletterNotification(email);
  return sendEmail({ to: internalInbox, replyTo: email, ...message });
}

/** Confirm newsletter signup to the subscriber. */
export async function sendNewsletterConfirmation(email: string): Promise<boolean> {
  const message = buildNewsletterConfirmation();
  return sendEmail({ to: email, replyTo: replyToEmail, ...message });
}

/** Admin diagnostic: send a test message to the internal inbox. */
export async function sendTestEmail(to?: string): Promise<{
  ok: boolean;
  message: string;
}> {
  if (!isEmailConfigured()) {
    return {
      ok: false,
      message:
        "Resend is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL.",
    };
  }

  const recipient = to || internalInbox;
  const ok = await sendEmail({
    to: recipient,
    replyTo: internalInbox,
    ...buildTestEmail(fromEmail),
  });

  return ok
    ? { ok: true, message: `Test email sent to ${recipient}.` }
    : {
        ok: false,
        message:
          "Failed to send test email. Check Resend logs and domain DNS settings.",
      };
}
