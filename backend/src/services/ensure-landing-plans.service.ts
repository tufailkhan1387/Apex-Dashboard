import type { BillingCycle } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import {
  normalizeLandingPlanSlug,
  planNameMatchesLandingSlug,
  type LandingPlanSlug,
} from "../lib/landing-plans.js";
import { getStripe, isStripeConfigured } from "../lib/stripe.js";

type Desired = {
  name: string;
  description: string;
  amountCents: number;
  billingCycle: BillingCycle;
  sortOrder: number;
  features: string[];
};

/** Canonical landing catalog — amounts match the public pricing page. */
export const LANDING_PLAN_CATALOG: Desired[] = [
  {
    name: "Starter",
    description: "Best for solo clinics getting started.",
    amountCents: 29900,
    billingCycle: "MONTHLY",
    sortOrder: 10,
    features: [
      "AI phone receptionist",
      "1,000 AI call minutes",
      "Appointment booking from real availability",
      "SMS OTP confirmation",
      "Doctor dashboard",
      "Stripe plan billing",
    ],
  },
  {
    name: "Starter",
    description: "Best for solo clinics getting started.",
    amountCents: 299000,
    billingCycle: "YEARLY",
    sortOrder: 11,
    features: [
      "AI phone receptionist",
      "1,000 AI call minutes",
      "Appointment booking from real availability",
      "SMS OTP confirmation",
      "Doctor dashboard",
      "Stripe plan billing",
    ],
  },
  {
    name: "Growth",
    description: "Best for established clinics.",
    amountCents: 59900,
    billingCycle: "MONTHLY",
    sortOrder: 20,
    features: [
      "Everything in Starter",
      "2,500 AI call minutes",
      "Follow-up scheduling",
      "Clinic team users",
      "My Clinic phone AI configuration",
    ],
  },
  {
    name: "Growth",
    description: "Best for established clinics.",
    amountCents: 599000,
    billingCycle: "YEARLY",
    sortOrder: 21,
    features: [
      "Everything in Starter",
      "2,500 AI call minutes",
      "Follow-up scheduling",
      "Clinic team users",
      "My Clinic phone AI configuration",
    ],
  },
  {
    name: "Pilot",
    description: "Growth for 1 year at a locked rate.",
    amountCents: 480000,
    billingCycle: "YEARLY",
    sortOrder: 30,
    features: [
      "Same Growth experience",
      "2,500 AI call minutes",
      "Locked $400/month rate for 1 year",
      "Billed $4,800 yearly",
    ],
  },
];

let ensureInFlight: Promise<void> | null = null;

async function ensureOnePlan(desired: Desired) {
  const stripe = getStripe();
  const slug = normalizeLandingPlanSlug(desired.name) as LandingPlanSlug;
  const existingRows = await prisma.subscriptionPlan.findMany({
    where: { billingCycle: desired.billingCycle },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  const existing =
    existingRows.find((row) => planNameMatchesLandingSlug(row.name, slug)) ?? null;

  if (!existing) {
    const product = await stripe.products.create({
      name: `${desired.name} (${desired.billingCycle === "YEARLY" ? "Yearly" : "Monthly"})`,
      description: desired.description,
      metadata: { platform: "ai-receptionist", plan: desired.name },
    });
    const price = await stripe.prices.create({
      product: product.id,
      currency: "usd",
      unit_amount: desired.amountCents,
      recurring: { interval: desired.billingCycle === "YEARLY" ? "year" : "month" },
      metadata: { platform: "ai-receptionist", plan: desired.name },
    });
    await prisma.subscriptionPlan.create({
      data: {
        name: desired.name,
        description: desired.description,
        amountCents: desired.amountCents,
        currency: "usd",
        billingCycle: desired.billingCycle,
        features: desired.features,
        stripeProductId: product.id,
        stripePriceId: price.id,
        isActive: true,
        sortOrder: desired.sortOrder,
      },
    });
    return;
  }

  let stripePriceId = existing.stripePriceId;
  const needsNewPrice =
    existing.amountCents !== desired.amountCents ||
    existing.billingCycle !== desired.billingCycle;

  if (needsNewPrice) {
    const price = await stripe.prices.create({
      product: existing.stripeProductId,
      currency: "usd",
      unit_amount: desired.amountCents,
      recurring: { interval: desired.billingCycle === "YEARLY" ? "year" : "month" },
      metadata: { platform: "ai-receptionist", plan: desired.name },
    });
    await stripe.prices.update(existing.stripePriceId, { active: false }).catch(() => undefined);
    stripePriceId = price.id;
  }

  await stripe.products
    .update(existing.stripeProductId, {
      name: `${desired.name} (${desired.billingCycle === "YEARLY" ? "Yearly" : "Monthly"})`,
      description: desired.description,
      active: true,
    })
    .catch(() => undefined);

  await prisma.subscriptionPlan.update({
    where: { id: existing.id },
    data: {
      name: desired.name,
      description: desired.description,
      amountCents: desired.amountCents,
      features: desired.features,
      stripePriceId,
      isActive: true,
      sortOrder: desired.sortOrder,
    },
  });
}

/** Create/update Starter, Growth, and Pilot Stripe prices + DB rows (idempotent). */
export async function ensureLandingPlans(): Promise<void> {
  if (!isStripeConfigured()) {
    throw new Error("Stripe is not configured");
  }
  if (!ensureInFlight) {
    ensureInFlight = (async () => {
      for (const desired of LANDING_PLAN_CATALOG) {
        await ensureOnePlan(desired);
      }
    })().finally(() => {
      ensureInFlight = null;
    });
  }
  await ensureInFlight;
}
