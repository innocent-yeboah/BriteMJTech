"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Check,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Phone,
} from "lucide-react";
import { promoSchema, type PromoInput } from "@/lib/validations";
import { submitPromo } from "@/app/actions/submit";
import type { z } from "zod";
import { Input, Textarea, Label, FieldError } from "@/components/ui/field";
import {
  promoBanner,
  promoClientTypes,
  promoEndsAtMs,
  promoServices,
} from "@/lib/promo";
import { whatsappLink } from "@/lib/site";
import { cn } from "@/lib/utils";

const SUBMIT_FAILED_MESSAGE =
  "We couldn't send your request. Please check your connection and try again, or call us on 020 341 2477.";

const PROMO_WHATSAPP = whatsappLink(
  "Hi BriteMJ Technologies, I'd like to claim the 30% off promotion.",
);

type Status = "checking" | "open" | "ended";

/**
 * Decides whether the promotion is open in the browser, so the static page
 * never shows a stale "open" or "ended" state from build time. The server
 * action checks again on submit.
 */
function usePromoStatus(): Status {
  const [status, setStatus] = useState<Status>("checking");
  useEffect(() => {
    const evaluate = () =>
      setStatus(
        promoBanner.enabled && Date.now() <= promoEndsAtMs ? "open" : "ended",
      );
    evaluate();
    const remaining = promoEndsAtMs - Date.now();
    if (remaining <= 0 || remaining > 2_147_483_647) return;
    const timer = window.setTimeout(evaluate, remaining + 1000);
    return () => window.clearTimeout(timer);
  }, []);
  return status;
}

function ContactFallback({ dark = false }: { dark?: boolean }) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-semibold",
        dark ? "text-white" : "text-[#0A0A0A]",
      )}
    >
      <span className={dark ? "text-white/80" : "text-neutral-600"}>
        Prefer to talk?
      </span>
      <a
        href="tel:+233203412477"
        className="inline-flex min-h-[40px] items-center gap-1.5 underline-offset-4 hover:underline"
      >
        <Phone className="h-4 w-4 text-[#E63946]" aria-hidden="true" />
        Call 020 341 2477
      </a>
      <a
        href={PROMO_WHATSAPP}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-[40px] items-center gap-1.5 underline-offset-4 hover:underline"
      >
        <MessageCircle className="h-4 w-4 text-[#E63946]" aria-hidden="true" />
        WhatsApp us
      </a>
    </div>
  );
}

export function PromoEndedCard() {
  return (
    <div className="rounded-2xl border-t-4 border-[#E63946] bg-white p-8 text-center shadow-xl sm:p-10">
      <h2 className="font-heading text-2xl font-bold text-[#0A0A0A]">
        This 30% off promotion has ended
      </h2>
      <p className="mx-auto mt-3 max-w-md text-neutral-700">
        Thank you for your interest. You can still request a quote or book a
        free site inspection, and our team will be glad to help.
      </p>
      <Link
        href="/quote"
        className="mt-6 inline-flex min-h-[48px] items-center justify-center rounded-lg bg-[#E63946] px-7 py-3 font-heading text-base font-bold text-white transition-colors hover:bg-[#0A0A0A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2"
      >
        Request a Quote
      </Link>
      <div className="mt-6">
        <ContactFallback />
      </div>
    </div>
  );
}

export function PromoForm() {
  const status = usePromoStatus();
  const [serverError, setServerError] = useState<string | null>(null);
  const [endedOnSubmit, setEndedOnSubmit] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof promoSchema>, unknown, PromoInput>({
    resolver: zodResolver(promoSchema),
    mode: "onTouched",
    defaultValues: {
      name: "",
      phone: "",
      email: "",
      clientType: undefined,
      services: [],
      location: "",
      message: "",
      company: "",
    },
  });

  const selectedServices = watch("services") ?? [];
  const clientType = watch("clientType");

  function toggleService(name: (typeof promoServices)[number]) {
    const next = selectedServices.includes(name)
      ? selectedServices.filter((s) => s !== name)
      : [...selectedServices, name];
    setValue("services", next, { shouldValidate: true });
  }

  async function onSubmit(values: PromoInput) {
    setServerError(null);
    let result: Awaited<ReturnType<typeof submitPromo>>;
    try {
      result = await submitPromo(values);
    } catch (error) {
      console.error("[PromoForm] submit failed:", error);
      setServerError(SUBMIT_FAILED_MESSAGE);
      return;
    }
    if (result?.ok) {
      setSuccess(result.message);
    } else if (result?.ended) {
      setEndedOnSubmit(true);
    } else {
      setServerError(result?.message || SUBMIT_FAILED_MESSAGE);
    }
  }

  if (status === "ended" || endedOnSubmit) return <PromoEndedCard />;

  if (success) {
    return (
      <div
        role="status"
        className="rounded-2xl border-t-4 border-[#E63946] bg-white p-8 text-center shadow-xl sm:p-10"
      >
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E63946] text-white">
          <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
        </span>
        <h2 className="mt-5 font-heading text-2xl font-bold text-[#0A0A0A]">
          Thank you — your promo request is in
        </h2>
        <p className="mx-auto mt-3 max-w-md text-neutral-700">{success}</p>
        <div className="mt-6">
          <ContactFallback />
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-black/5">
      <div className="border-b-4 border-[#E63946] bg-[#0A0A0A] px-6 py-5 text-white sm:px-8">
        <p className="font-heading text-xs font-bold uppercase tracking-[0.16em] text-[#E63946]">
          30% off promo form
        </p>
        <h2 className="mt-1 font-heading text-xl font-bold text-white sm:text-2xl">
          Claim your 30% off
        </h2>
        <p className="mt-1 text-sm text-white/80">
          Fill in your details and our team will contact you about the
          promotion.
        </p>
      </div>

      {status === "checking" ? (
        <div className="px-6 py-12 text-center text-sm text-neutral-600 sm:px-8">
          Loading the promo form…
        </div>
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-6 px-5 py-6 sm:px-8 sm:py-8"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="promo-name" required className="text-[#0A0A0A]">
                Full Name
              </Label>
              <Input
                id="promo-name"
                autoComplete="name"
                placeholder="Your full name"
                aria-invalid={!!errors.name}
                {...register("name")}
              />
              <FieldError message={errors.name?.message} />
            </div>

            <div>
              <Label htmlFor="promo-phone" required className="text-[#0A0A0A]">
                Phone / WhatsApp Number
              </Label>
              <Input
                id="promo-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="e.g. 020 341 2477"
                aria-invalid={!!errors.phone}
                {...register("phone")}
              />
              <FieldError message={errors.phone?.message} />
            </div>

            <div>
              <Label htmlFor="promo-email" required className="text-[#0A0A0A]">
                Email Address
              </Label>
              <Input
                id="promo-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
                aria-invalid={!!errors.email}
                {...register("email")}
              />
              <FieldError message={errors.email?.message} />
            </div>
          </div>

          <fieldset>
            <legend className="mb-1.5 block text-sm font-semibold text-[#0A0A0A]">
              Are you a new or existing client?
              <span className="ml-0.5 text-[#D62839]">*</span>
            </legend>
            <div className="grid grid-cols-2 gap-3">
              {promoClientTypes.map((type) => {
                const active = clientType === type;
                return (
                  <label
                    key={type}
                    className={cn(
                      "flex min-h-[48px] cursor-pointer items-center justify-center rounded-full border-2 px-4 py-2.5 text-sm font-semibold transition-colors focus-within:ring-2 focus-within:ring-[#E63946] focus-within:ring-offset-2",
                      active
                        ? "border-[#0A0A0A] bg-[#0A0A0A] text-white"
                        : "border-neutral-300 bg-white text-[#0A0A0A] hover:border-[#0A0A0A]",
                    )}
                  >
                    <input
                      type="radio"
                      value={type}
                      className="sr-only"
                      {...register("clientType")}
                    />
                    {type}
                  </label>
                );
              })}
            </div>
            <FieldError message={errors.clientType?.message} />
          </fieldset>

          <fieldset>
            <legend className="mb-1.5 block text-sm font-semibold text-[#0A0A0A]">
              Services Interested In
              <span className="ml-0.5 text-[#D62839]">*</span>
            </legend>
            <p className="mb-3 text-xs text-neutral-600">
              Tick everything you are considering.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {promoServices.map((service) => {
                const checked = selectedServices.includes(service);
                return (
                  <button
                    type="button"
                    key={service}
                    onClick={() => toggleService(service)}
                    aria-pressed={checked}
                    className={cn(
                      "flex min-h-[48px] items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E63946] focus-visible:ring-offset-2",
                      checked
                        ? "border-[#E63946] bg-[#fdf2f3]"
                        : "border-neutral-200 bg-white hover:border-[#0A0A0A]",
                    )}
                  >
                    <span className="text-sm font-semibold text-[#0A0A0A]">
                      {service}
                    </span>
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded border-2",
                        checked
                          ? "border-[#E63946] bg-[#E63946] text-white"
                          : "border-neutral-400",
                      )}
                    >
                      {checked ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
            <FieldError message={errors.services?.message} />
          </fieldset>

          <div>
            <Label htmlFor="promo-location" className="text-[#0A0A0A]">
              Property / Site Location
            </Label>
            <Input
              id="promo-location"
              autoComplete="address-level2"
              placeholder="e.g. East Legon, Spintex, Tema"
              aria-invalid={!!errors.location}
              {...register("location")}
            />
            <FieldError message={errors.location?.message} />
          </div>

          <div>
            <Label htmlFor="promo-message" className="text-[#0A0A0A]">
              Brief Project Details{" "}
              <span className="font-normal text-neutral-500">(optional)</span>
            </Label>
            <Textarea
              id="promo-message"
              placeholder="Tell us about the property or what you would like installed."
              aria-invalid={!!errors.message}
              {...register("message")}
            />
            <FieldError message={errors.message?.message} />
          </div>

          {/* Honeypot */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hidden"
            {...register("company")}
          />

          {serverError ? (
            <p role="alert" className="text-sm font-semibold text-[#D62839]">
              {serverError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-lg bg-[#E63946] px-7 py-3.5 font-heading text-base font-bold text-white shadow-md transition-colors hover:bg-[#0A0A0A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70 sm:text-lg"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />{" "}
                Submitting…
              </>
            ) : (
              "Claim My 30% Off Promo"
            )}
          </button>

          <p className="text-center text-xs text-neutral-500">
            We only use your details to respond to this promo request.
          </p>

          <div className="border-t border-neutral-200 pt-5">
            <ContactFallback />
          </div>
        </form>
      )}
    </div>
  );
}
