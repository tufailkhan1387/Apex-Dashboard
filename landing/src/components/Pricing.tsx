import { useState } from "react"
import { Check } from "lucide-react"
import { openStripeCheckoutForPlan, type LandingPlanSlug } from "../lib/app"

/* LEGACY pricing cards restyled to Apex mint/navy scheme — same plan copy & checkout logic. */

type Period = "monthly" | "yearly"

type Plan = {
  slug: LandingPlanSlug
  name: string
  forText: string
  badge?: string
  badgeOutline?: boolean
  featured?: boolean
  pilot?: boolean
  cta: string
  monthly: { amt: string; per: string; sub: string }
  yearly: { amt: string; per: string; sub: string }
  includes?: string
  features: string[]
}

const plans: Plan[] = [
  {
    slug: "starter",
    name: "Starter",
    forText: "Best for solo clinics getting started.",
    cta: "Choose Starter",
    monthly: { amt: "$299", per: "/month", sub: "Billed monthly" },
    yearly: { amt: "$2,990", per: "/year", sub: "Billed yearly · about $249/month" },
    features: [
      "AI phone receptionist",
      "1,000 AI call minutes",
      "Appointment booking from real availability",
      "Email OTP confirmation",
      "Doctor dashboard",
      "Appointments management",
      "Patient list",
      "Basic medical records and reports",
      "Automated appointment reminders",
      "Email notifications",
      "Availability calendar",
      "Stripe plan billing",
    ],
  },
  {
    slug: "growth",
    name: "Growth",
    forText: "Best for established clinics.",
    badge: "Most popular",
    featured: true,
    cta: "Choose Growth",
    monthly: { amt: "$599", per: "/month", sub: "Billed monthly" },
    yearly: { amt: "$5,990", per: "/year", sub: "Billed yearly · about $499/month" },
    includes: "Everything in Starter, plus",
    features: [
      "2,500 AI call minutes",
      "Follow-up scheduling",
      "Patient timeline with clinical notes and prescriptions",
      "Medical record upload requests via email",
      "Appointment invoice links (Stripe)",
      "Clinic team users with permissions",
      "Activity history and richer notifications",
      "My Clinic phone AI configuration (greeting, language, voice, sync)",
      "Advanced practice dashboard workflows",
    ],
  },
  {
    slug: "pilot",
    name: "Pilot",
    forText: "Growth for 1 year at a locked rate.",
    badge: "Locked rate",
    badgeOutline: true,
    pilot: true,
    cta: "Start Pilot",
    monthly: {
      amt: "$400",
      per: "/month",
      sub: "$400/month rate locked for one year · billed $4,800 yearly",
    },
    yearly: {
      amt: "$4,800",
      per: "/year",
      sub: "Billed $4,800 yearly · $400/month rate locked for one year",
    },
    includes: "Same Growth experience · rate locked for 12 months",
    features: [
      "All Growth capabilities",
      "Locked $400/month rate for 1 year",
      "Billed $4,800 yearly",
      "Ideal for clinics piloting AI Receptionist with full Growth workflows",
    ],
  },
]

export default function Pricing() {
  const [period, setPeriod] = useState<Period>("monthly")
  const [busySlug, setBusySlug] = useState("")
  const [error, setError] = useState("")

  async function choosePlan(slug: LandingPlanSlug) {
    setError("")
    setBusySlug(slug)
    try {
      await openStripeCheckoutForPlan(slug, period)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open Stripe checkout.")
      setBusySlug("")
    }
  }

  return (
    <section className="apex-pricing" id="pricing">
      <div className="container">
        <div className="apex-section-head">
          <h2>Simple plans for growing clinics</h2>
          <p>Monthly or yearly billing. Upgrade when your clinic is ready.</p>
          <div className="apex-toggle" id="pricing-toggle">
            <button
              type="button"
              className={period === "monthly" ? "active" : ""}
              onClick={() => setPeriod("monthly")}
            >
              Monthly
            </button>
            <button
              type="button"
              className={period === "yearly" ? "active" : ""}
              onClick={() => setPeriod("yearly")}
            >
              Yearly
            </button>
          </div>
        </div>

        {error ? <p className="apex-pricing-error">{error}</p> : null}

        <div className="apex-pricing-grid" id="pricing-grid">
          {plans.map((plan) => {
            const price = period === "yearly" ? plan.yearly : plan.monthly
            const busy = busySlug === plan.slug
            return (
              <article
                className={`apex-plan-card${plan.featured ? " featured" : ""}${plan.pilot ? " pilot" : ""}`}
                id={`pricing-${plan.slug}`}
                key={plan.slug}
              >
                {plan.badge ? (
                  <span className={`apex-plan-badge${plan.badgeOutline ? " outline" : ""}`}>
                    {plan.badge}
                  </span>
                ) : null}
                <h3>{plan.name}</h3>
                <p className="apex-plan-tag">{plan.forText}</p>
                <div className="apex-plan-price">
                  <strong>{price.amt}</strong>
                  <span>{price.per}</span>
                </div>
                <p className="apex-plan-billing">{price.sub}</p>
                {plan.includes ? <p className="apex-plan-includes">{plan.includes}</p> : null}
                <ul>
                  {plan.features.map((feature) => (
                    <li key={feature}>
                      <Check size={16} strokeWidth={2.6} aria-hidden />
                      {feature}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className={`apex-btn ${plan.featured ? "apex-btn-navy" : "apex-btn-teal"}`}
                  disabled={Boolean(busySlug)}
                  onClick={() => void choosePlan(plan.slug)}
                >
                  {busy ? "Opening Stripe…" : plan.cta}
                </button>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
