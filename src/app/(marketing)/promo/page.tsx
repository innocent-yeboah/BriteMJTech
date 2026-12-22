import type { Metadata } from "next";
import { CalendarClock, PackageCheck, Users } from "lucide-react";
import { Container } from "@/components/ui/container";
import { PromoForm } from "@/components/forms/promo-form";
import { BreadcrumbJsonLd } from "@/components/structured-data";
import { createPageMetadata } from "@/lib/seo";
import { promoServices } from "@/lib/promo";

export const metadata: Metadata = createPageMetadata({
  title: "30% Off Promo — Claim Your Discount",
  description:
    "Claim 30% off BriteMJ Technologies security and smart-systems full packages (equipment + installation). Open to new and existing clients until 31 January 2027.",
  path: "/promo",
});

const terms = [
  {
    icon: PackageCheck,
    title: "Full packages",
    text: "Applies to full packages: equipment + installation.",
  },
  {
    icon: Users,
    title: "New & existing clients",
    text: "Open to both new and existing clients.",
  },
  {
    icon: CalendarClock,
    title: "Valid until 31 January 2027",
    text: "Submit the promo form before the offer ends.",
  },
];

export default function PromoPage() {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "/" },
          { name: "30% Off Promo", url: "/promo" },
        ]}
      />

      <section className="bg-[#0A0A0A] text-white">
        <Container>
          <div className="grid gap-10 py-10 md:py-14 lg:grid-cols-12 lg:gap-12 lg:py-16">
            {/* Offer details */}
            <div className="lg:col-span-5 lg:pt-2">
              <p className="inline-flex items-center rounded-sm bg-[#E63946] px-3 py-1 font-heading text-xs font-extrabold uppercase tracking-[0.16em] text-white">
                Limited-time offer
              </p>
              <h1 className="mt-5 font-heading text-4xl font-extrabold leading-[1.05] text-white sm:text-5xl">
                <span className="text-[#E63946]">30% off</span>
                <span className="mt-2 block text-2xl font-bold sm:text-3xl">
                  all BriteMJ Technologies security &amp; smart-systems services
                </span>
              </h1>
              <p className="mt-4 text-base leading-relaxed text-white/85">
                Save 30% on full packages (equipment + installation). Open to
                new and existing clients. Valid until 31 January 2027.
              </p>

              <h2 className="mt-7 font-heading text-sm font-bold uppercase tracking-[0.14em] text-white">
                Services included
              </h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {promoServices.map((service) => (
                  <li
                    key={service}
                    className="flex items-center gap-2.5 text-sm font-medium text-white"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-[#E63946]"
                      aria-hidden="true"
                    />
                    {service}
                  </li>
                ))}
              </ul>

              <dl className="mt-7 space-y-3">
                {terms.map((term) => (
                  <div
                    key={term.title}
                    className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-4"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E63946] text-white">
                      <term.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <dt className="font-heading text-sm font-bold text-white">
                        {term.title}
                      </dt>
                      <dd className="text-sm text-white/80">{term.text}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            </div>

            {/* Form */}
            <div id="promo-form" className="lg:col-span-7">
              <PromoForm />
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
