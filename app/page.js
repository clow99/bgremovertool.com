import Link from "next/link";
import SubscribeButton from "@/components/SubscribeButton";
import HeroStats from "@/components/HeroStats";
import MultiUploadDropzone from "@/components/MultiUploadDropzone";
import SiteHeader from "@/components/SiteHeader";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";

const heroHighlights = [
  {
    title: "True-to-life edges",
    description:
      "Glass, fur, and complex silhouettes stay crisp—no halos, no manual masking.",
  },
  {
    title: "Brand-matched backgrounds",
    description:
      "Generate backdrop suggestions tuned to your palette, lighting, and guidelines.",
  },
  {
    title: "Marketplace-ready exports",
    description:
      "Instant ratios and file types for Shopify, Etsy, Amazon, and custom storefronts.",
  },
];

const heroLogos = [
  "GlowRow",
  "Northbound Studio",
  "Atlas Supply Co.",
  "Frame & Flourish",
];

const stats = [
  {
    value: 12,
    suffix: "M+",
    label: "Images processed by creators and brands.",
  },
  {
    value: 4.9,
    suffix: "/5",
    decimals: 1,
    label: "Average rating from 8,000+ happy customers.",
  },
  {
    value: 3,
    prefix: "<",
    suffix: "s",
    label: "Average speed per image, even on large files.",
  },
];

const beforeAfterExamples = [
  {
    before: "/happy-woman-hold-hand-megaphone-min.jpg",
    after: "/happy-woman-hold-hand-megaphone-min-nobg.png",
    alt: "Woman with megaphone",
  },
  {
    before: "/medium-shot-man-holding-megaphone-min.jpg",
    after: "/medium-shot-man-holding-megaphone-min-nobg.png",
    alt: "Man holding megaphone",
  },
  {
    before: "/photo-de6544bf-5ebd-4c31-92be-72cc866a52e7 - Copy-min.jpg",
    after: "/photo-de6544bf-5ebd-4c31-92be-72cc866a52e7 - Copy-min-nobg.png",
    alt: "Portrait photo",
  },
];

const features = [
  {
    title: "Studio lighting in a click",
    description:
      "Our AI auto-balances exposure and contrast so your subject pops against any background.",
    icon: SparklesIcon,
  },
  {
    title: "Batch ready API",
    description:
      "Process thousands of product images via our API or drag-and-drop desktop uploader.",
    icon: LayersIcon,
  },
  {
    title: "Privacy-first infrastructure",
    description:
      "Images are encrypted in transit and at rest, then removed from our servers after 24 hours.",
    icon: ShieldIcon,
  },
  {
    title: "Export in any format",
    description:
      "Download transparent PNGs, layered PSDs, or drop shadows tailored to your storefront.",
    icon: DownloadIcon,
  },
];

const steps = [
  {
    title: "Upload your image",
    description:
      "Drop a JPG or PNG up to 25 MB. No background prep needed—our model identifies the subject automatically.",
  },
  {
    title: "Let the AI work",
    description:
      "In seconds, we isolate your subject, clean the edges, and smooth any rough silhouettes.",
  },
  {
    title: "Download & share",
    description:
      "Export a transparent PNG or layer it onto a new background using our presets or your own brand imagery.",
  },
];

const testimonials = [
  {
    quote:
      "We replaced a full day of manual Photoshop work with BGRemover. Our listings look consistent and conversions are up 18%.",
    author: "Sasha Ortiz",
    role: "Head of Creative, Lumina Jewelry",
  },
  {
    quote:
      "Hair, fur, translucent bottles—BGRemover nails details that every other tool struggles with. It just works.",
    author: "Daniel Park",
    role: "Senior Retoucher, Studio North",
  },
];

const faqs = [
  {
    question: "Can I use BGRemover for commercial projects?",
    answer:
      "Absolutely. Everything you create is yours to use across e-commerce, marketing, and social campaigns.",
  },
  {
    question: "Do I need an account to try it?",
    answer:
      "Yep—sign in with Google to unlock 20 free credits and keep your usage in sync across devices.",
  },
  {
    question: "How do credits work?",
    answer:
      "Each processed image costs one credit. Every account starts with 20 free credits, and the Pro plan at $10/mo includes 250 credits with 60-day rollover.",
  },
];

const pricingTiers = [
  {
    key: "pro-monthly",
    title: "Pro — $10/mo",
    description:
      "Perfect for growing shops that need consistent, on-brand imagery.",
    badge: "Popular",
    priceKey: "pro-monthly",
    buttonLabel: "Subscribe & unlock 250 credits / month",
    buttonVariant: "primary",
    buttonSuccess: "Subscribed!",
    features: [
      "250 credits every month",
      "Batch upload up to 100 images at once",
      "API access with usage analytics",
      "Priority chat + email support",
    ],
  },
  {
    key: "creator-pack",
    title: "Creator Pack — $12 one-time",
    description:
      "Top up 250 credits whenever you need a quick boost for launches or campaigns.",
    priceKey: "creator-pack",
    buttonLabel: "Buy 250 credits",
    buttonVariant: "outline",
    buttonSuccess: "Credits added!",
    features: [
      "250 credits added immediately",
      "Keep using the erase/restore editor",
      "Perfect for seasonal drops and promos",
    ],
  },
  {
    key: "studio-pack",
    title: "Studio Pack — $30 one-time",
    description:
      "Give your team 750 credits for busy production weeks and catalog shoots.",
    priceKey: "studio-pack",
    buttonLabel: "Buy 750 credits",
    buttonVariant: "outline",
    buttonSuccess: "Credits added!",
    features: [
      "750 credits for high-volume days",
      "Priority processing queue during peak hours",
      "Share credits across your whole team",
    ],
  },
  {
    key: "concurrency-addon",
    title: "Concurrent Processing Add-on — $18/mo",
    description:
      "Keep the queue moving with up to 3 simultaneous background removal jobs.",
    badge: "New",
    priceKey: "concurrency-addon",
    buttonLabel: "Enable concurrent jobs",
    buttonVariant: "outline",
    buttonSuccess: "Addon enabled!",
    features: [
      "Run up to 3 images at once",
      "Auto-scales during peak launches",
      "Works alongside any credit plan",
    ],
  },
  {
    key: "enterprise",
    title: "Enterprise",
    description:
      "Need 10,000+ images per month, SSO, or dedicated SLAs? Let’s tailor a plan for your team.",
    actionType: "link",
    buttonHref: "mailto:hello@bgremover.app",
    buttonLabel: "Talk to sales",
    features: [
      "Custom credit bundles",
      "Dedicated success manager",
      "Private deployment options",
      "SLA-backed support, 99.9% uptime",
    ],
  },
];

function SparklesIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3.75 13.8 9l5.2 1.8-5.2 1.8L12 18.75l-1.8-6.15L5 10.8 10.2 9 12 3.75z" />
      <path d="M7.5 4.5 8 6l1.5.5L8 7 7.5 8.5 7 7 5.5 6.5 7 6l.5-1.5z" />
    </svg>
  );
}

function LayersIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="m12 4 9 5-9 5-9-5 9-5z" />
      <path d="m3 14 9 5 9-5" />
    </svg>
  );
}

function ShieldIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3 4.5 6v6c0 5.25 4.5 8.25 7.5 9.75 3-1.5 7.5-4.5 7.5-9.75V6L12 3z" />
      <path d="M9.75 11.25 11.25 12.75 14.25 9.75" />
    </svg>
  );
}

function DownloadIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3v12" />
      <path d="m8.25 11.25 3.75 3.75 3.75-3.75" />
      <path d="M4.5 18.75h15" />
    </svg>
  );
}

function CheckIcon({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}

export default function HomePage() {
  return (
    <div className="relative isolate overflow-hidden pb-24">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-44 top-[-10rem] h-[26rem] w-[26rem] rounded-full bg-sky-500/30 blur-3xl" />
        <div className="absolute right-[-9rem] top-[3rem] h-[24rem] w-[24rem] rounded-full bg-indigo-600/25 blur-3xl" />
        <div className="absolute inset-x-0 bottom-0 h-[28rem] bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
      </div>

      <div className="container mx-auto flex flex-col px-6 sm:px-10">
        <SiteHeader />

        <main className="space-y-16 md:space-y-20 lg:space-y-24">
          <section className="relative overflow-hidden rounded-[48px] px-8 py-12 md:px-0 lg:py-20">
            <div className="relative grid gap-16 lg:grid-cols-4">
              <div className="space-y-12 lg:col-span-3">
                <div className="space-y-8">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.32em] text-indigo-200">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    AI background removal suite
                  </div>

                  <div className="space-y-6">
                    <h1 className="max-w-3xl text-4xl font-semibold leading-[1.08] text-white sm:text-5xl lg:text-[56px]">
                      Make every product photo{" "}
                      <span className="bg-gradient-to-r from-indigo-400 via-sky-300 to-emerald-300 bg-clip-text font-bold text-transparent [-webkit-background-clip:text] [-webkit-text-fill-color:transparent]">
                        shoppable
                      </span>{" "}
                      in seconds.
                    </h1>
                    <p className="max-w-2xl text-lg text-slate-200">
                      BGRemover cleans edges, restores realistic lighting, and
                      suggests on-brand backgrounds so your next collection goes
                      live without manual retouching.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <Link
                      href="#demo"
                      className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-400 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                    >
                      Remove background now
                    </Link>
                    <Link
                      href="#pricing"
                      className="inline-flex items-center gap-2 rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:border-white/40 hover:text-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                    >
                      View pricing
                    </Link>
                    <SubscribeButton />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {heroHighlights.map((highlight) => (
                      <div
                        key={highlight.title}
                        className="rounded-3xl border border-white/10 bg-white/10 p-5 shadow-[0_12px_48px_rgba(15,23,42,0.35)] transition duration-200 hover:-translate-y-1 hover:border-white/20 hover:bg-white/20"
                      >
                        <div className="flex items-start gap-3">
                          <CheckIcon className="mt-1 h-5 w-5 text-emerald-300" />
                          <div className="space-y-1">
                            <p className="text-sm font-semibold text-white">
                              {highlight.title}
                            </p>
                            <p className="text-xs leading-relaxed text-slate-300">
                              {highlight.description}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <HeroStats stats={stats} className="h-fit" />
            </div>
          </section>

          <section id="examples" className="space-y-10">
            <div className="max-w-3xl space-y-4 text-center mx-auto">
              <h2 className="text-3xl font-semibold text-white sm:text-4xl">
                See the magic in action
              </h2>
              <p className="text-base text-slate-300">
                Drag the slider to compare the original image with the
                background removed. Notice how our AI preserves fine details
                like hair and edges perfectly.
              </p>
            </div>

            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {beforeAfterExamples.map((example, index) => (
                <div key={index} className="space-y-3">
                  <BeforeAfterSlider
                    beforeImage={example.before}
                    afterImage={example.after}
                    alt={example.alt}
                  />
                  <p className="text-center text-sm text-slate-400">
                    {example.alt}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section
            id="demo"
            className="relative grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]"
          >
            <div className="space-y-6">
              <h2 className="text-3xl font-semibold text-white sm:text-4xl">
                Try the background remover right now
              </h2>
              <p className="text-base text-slate-300">
                Upload any product photo, profile pic, or logo and see the
                transparent PNG in seconds. Your file is processed securely and
                never leaves our encrypted storage.
              </p>
              <ul className="space-y-3 text-sm text-slate-400">
                <li className="flex items-center gap-2">
                  <CheckIcon className="h-4 w-4 text-emerald-400" /> Drag and
                  drop JPG or PNG files up to 25 MB.
                </li>
                <li className="flex items-center gap-2">
                  <CheckIcon className="h-4 w-4 text-emerald-400" /> Keep
                  transparent shadows or add a solid backdrop instantly.
                </li>
                <li className="flex items-center gap-2">
                  <CheckIcon className="h-4 w-4 text-emerald-400" /> Sign in to
                  unlock 20 free removals, then choose a plan when you need more
                  credits.
                </li>
              </ul>
            </div>

            <div className="glass relative overflow-hidden rounded-3xl border border-white/10 p-8">
              <MultiUploadDropzone />
            </div>
          </section>

          <section id="features" className="space-y-10">
            <div className="max-w-3xl space-y-4">
              <h2 className="text-3xl font-semibold text-white sm:text-4xl">
                Designed for product photographers, marketers, and creatives
              </h2>
              <p className="text-base text-slate-300">
                From solo makers to global studios, BGRemover plugs effortlessly
                into your workflow so you can publish faster without sacrificing
                quality.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="group relative overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-8 transition hover:border-white/20 hover:bg-white/10"
                  >
                    <div className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-full bg-indigo-500/10 text-indigo-300 transition group-hover:bg-indigo-500/20">
                      <Icon className="h-6 w-6" />
                    </div>
                    <h3 className="text-lg font-semibold text-white">
                      {feature.title}
                    </h3>
                    <p className="mt-3 text-sm text-slate-300">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section id="how-it-works" className="space-y-10">
            <div className="max-w-3xl space-y-4">
              <h2 className="text-3xl font-semibold text-white sm:text-4xl">
                Three quick steps to your perfect cutout
              </h2>
              <p className="text-base text-slate-300">
                No more manual masking or feathering. BGRemover is built to keep
                up with fast-moving creative teams.
              </p>
            </div>
            <ol className="grid gap-6 sm:grid-cols-3">
              {steps.map((step, index) => (
                <li
                  key={step.title}
                  className="relative flex h-full flex-col rounded-3xl border border-white/10 bg-white/5 p-6"
                >
                  <span className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-indigo-500/20 text-sm font-semibold text-indigo-200">
                    {index + 1}
                  </span>
                  <h3 className="text-lg font-semibold text-white">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-sm text-slate-300">
                    {step.description}
                  </p>
                  {index < steps.length - 1 && (
                    <div
                      className="absolute -right-3 top-1/2 hidden h-px w-6 translate-y-1/2 bg-slate-500/40 sm:block"
                      aria-hidden
                    />
                  )}
                </li>
              ))}
            </ol>
          </section>

          <section id="pricing" className="space-y-10">
            <div className="max-w-3xl space-y-4">
              <h2 className="text-3xl font-semibold text-white sm:text-4xl">
                Simple pricing that scales with you
              </h2>
              <p className="text-base text-slate-300">
                Start with 20 free credits, then unlock batch processing, API
                access, and priority support with the Pro plan.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
              {pricingTiers.map((tier) => (
                <div
                  key={tier.key}
                  className="flex h-full flex-col rounded-3xl border border-white/10 bg-white/5 p-8"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-xl font-semibold text-white">
                      {tier.title}
                    </h3>
                    {tier.badge && (
                      <div className="shrink-0 rounded-full bg-indigo-500/25 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-indigo-100">
                        {tier.badge}
                      </div>
                    )}
                  </div>
                  <p className="mt-3 text-sm text-slate-300">
                    {tier.description}
                  </p>
                  {tier.features?.length ? (
                    <ul className="mt-6 space-y-3 text-sm text-slate-300">
                      {tier.features.map((feature) => (
                        <li key={feature} className="flex items-center gap-2">
                          <CheckIcon className="h-4 w-4 text-emerald-400" />{" "}
                          {feature}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <div className="mt-auto pt-8">
                    {tier.actionType === "link" ? (
                      <Link
                        href={tier.buttonHref}
                        className="inline-flex items-center gap-2 rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:border-white/40"
                      >
                        {tier.buttonLabel}
                      </Link>
                    ) : (
                      <SubscribeButton
                        priceKey={tier.priceKey}
                        label={tier.buttonLabel}
                        successLabel={tier.buttonSuccess}
                        variant={tier.buttonVariant}
                        className="w-full justify-center"
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-10">
            <div className="max-w-3xl space-y-4">
              <h2 className="text-3xl font-semibold text-white sm:text-4xl">
                Loved by creatives everywhere
              </h2>
              <p className="text-base text-slate-300">
                From indie makers to Fortune 500 studios, BGRemover is the
                secret weapon for ecommerce-ready visuals.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {testimonials.map((testimonial) => (
                <blockquote
                  key={testimonial.author}
                  className="rounded-3xl border border-white/10 bg-white/5 p-8 text-slate-300"
                >
                  <p className="text-base italic text-slate-200">
                    “{testimonial.quote}”
                  </p>
                  <footer className="mt-6 text-sm font-medium text-slate-400">
                    {testimonial.author}
                    <span className="block text-xs font-normal text-slate-500">
                      {testimonial.role}
                    </span>
                  </footer>
                </blockquote>
              ))}
            </div>
          </section>

          <section id="faq" className="space-y-8">
            <div className="max-w-2xl space-y-3">
              <h2 className="text-3xl font-semibold text-white sm:text-4xl">
                Frequently asked questions
              </h2>
              <p className="text-base text-slate-300">
                Need more details? We’ve got you covered below, or reach out to
                our support team any time.
              </p>
            </div>

            <div className="space-y-4">
              {faqs.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-2xl border border-white/10 bg-white/5 p-6"
                >
                  <summary className="cursor-pointer text-base font-semibold text-white outline-none transition group-open:text-indigo-200">
                    {faq.question}
                  </summary>
                  <p className="mt-4 text-sm text-slate-300">{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>
        </main>

        <footer className="mt-24 border-t border-white/10 py-10 text-sm text-slate-500">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} BGRemover. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <Link
                href="mailto:support@bgremover.app"
                className="transition hover:text-slate-300"
              >
                support@bgremover.app
              </Link>
              <Link href="/privacy" className="transition hover:text-slate-300">
                Privacy
              </Link>
              <Link href="/terms" className="transition hover:text-slate-300">
                Terms
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
