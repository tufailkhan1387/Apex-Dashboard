import type { BillingCycle } from "@prisma/client";
import type Stripe from "stripe";
import { prisma } from "../lib/prisma.js";
import { getStripe, isStripeConfigured } from "../lib/stripe.js";
import { AppError } from "../utils/AppError.js";
import { env } from "../config/env.js";
import {
  ensureStripeCustomerForUser,
  getCurrentSubscriptionForUser,
  resolveCheckoutReturnOrigin,
} from "./subscription.service.js";

export type MinutePackId = "300" | "500" | "1000" | "2000";

export type MinutePack = {
  id: MinutePackId;
  minutes: number;
  amountCents: number;
  label: string;
  priceLabel: string;
};

/** Keep in sync with RingTable `minutePacks` — do not invent packs or prices. */
export const MINUTE_PACKS: MinutePack[] = [
  { id: "300", minutes: 300, amountCents: 6000, label: "300 minutes", priceLabel: "$60" },
  { id: "500", minutes: 500, amountCents: 10000, label: "500 minutes", priceLabel: "$100" },
  { id: "1000", minutes: 1000, amountCents: 17000, label: "1,000 minutes", priceLabel: "$170" },
  { id: "2000", minutes: 2000, amountCents: 30000, label: "2,000 minutes", priceLabel: "$300" },
];

export const PLAN_INCLUDED_MINUTES: Record<string, number> = {
  starter: 1000,
  growth: 2500,
  pilot: 2500,
};

export type MinutesBalance = {
  plan: string | null;
  includedMinutes: number;
  purchasedMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;
  allowanceMinutes: number;
  periodStart: string | null;
  periodEnd: string | null;
  periodSource: "subscription" | "calendar_month" | "none";
  packs: MinutePack[];
};

function packById(packId: string): MinutePack {
  const pack = MINUTE_PACKS.find((row) => row.id === packId);
  if (!pack) throw new AppError(400, "Unknown minute pack.");
  return pack;
}

export function includedMinutesForPlanName(planName: string | null | undefined) {
  const key = (planName || "").trim().toLowerCase();
  if (key.includes("starter")) return PLAN_INCLUDED_MINUTES.starter;
  if (key.includes("growth") || key.includes("pilot") || key.includes("professional")) {
    return PLAN_INCLUDED_MINUTES.growth;
  }
  return 0;
}

function startOfUtcMonth(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0));
}

function addUtcMonths(date: Date, months: number) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1, 0, 0, 0, 0));
}

function resolveMinutesPeriod(subscription: {
  status: string;
  billingCycle: BillingCycle;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
} | null) {
  if (
    subscription &&
    (subscription.status === "ACTIVE" || subscription.status === "TRIALING") &&
    subscription.currentPeriodEnd
  ) {
    const periodEnd = new Date(subscription.currentPeriodEnd);
    let periodStart = subscription.currentPeriodStart
      ? new Date(subscription.currentPeriodStart)
      : null;
    if (!periodStart || Number.isNaN(periodStart.getTime())) {
      const months = subscription.billingCycle === "YEARLY" ? 12 : 1;
      periodStart = new Date(periodEnd);
      periodStart.setUTCMonth(periodStart.getUTCMonth() - months);
    }
    if (!Number.isNaN(periodEnd.getTime()) && periodEnd > periodStart) {
      return {
        periodStart,
        periodEnd,
        periodSource: "subscription" as const,
      };
    }
  }

  const periodStart = startOfUtcMonth();
  return {
    periodStart,
    periodEnd: addUtcMonths(periodStart, 1),
    periodSource: "calendar_month" as const,
  };
}

async function sumPurchasedMinutes(doctorUserId: string) {
  const rows = await prisma.aiMinutePurchase.findMany({
    where: { doctorUserId, status: "paid" },
    select: { minutes: true },
  });
  return rows.reduce((sum, row) => sum + Math.max(0, row.minutes), 0);
}

async function sumUsedMinutes(doctorUserId: string, periodStart: Date, periodEnd: Date) {
  const agg = await prisma.voiceCall.aggregate({
    where: {
      doctorUserId,
      OR: [
        {
          startedAt: {
            gte: periodStart,
            lt: periodEnd,
          },
        },
        {
          startedAt: null,
          createdAt: {
            gte: periodStart,
            lt: periodEnd,
          },
        },
      ],
      durationSeconds: { not: null, gt: 0 },
    },
    _sum: { durationSeconds: true },
  });
  const seconds = agg._sum.durationSeconds ?? 0;
  return seconds > 0 ? Math.ceil(seconds / 60) : 0;
}

export function listMinutePacks() {
  return MINUTE_PACKS;
}

export async function getMinutesBalance(doctorUserId: string): Promise<MinutesBalance> {
  const subscription = await getCurrentSubscriptionForUser(doctorUserId);
  const includedMinutes = includedMinutesForPlanName(subscription?.planName);
  const period = resolveMinutesPeriod(
    subscription
      ? {
          status: subscription.status,
          billingCycle: subscription.billingCycle,
          currentPeriodStart: subscription.currentPeriodStart,
          currentPeriodEnd: subscription.currentPeriodEnd,
        }
      : null,
  );

  const [purchasedMinutes, usedMinutes] = await Promise.all([
    sumPurchasedMinutes(doctorUserId),
    sumUsedMinutes(doctorUserId, period.periodStart, period.periodEnd),
  ]);

  const allowanceMinutes = includedMinutes + purchasedMinutes;
  const remainingMinutes = Math.max(0, allowanceMinutes - usedMinutes);

  return {
    plan: subscription?.planName ?? null,
    includedMinutes,
    purchasedMinutes,
    usedMinutes,
    remainingMinutes,
    allowanceMinutes,
    periodStart: period.periodStart.toISOString(),
    periodEnd: period.periodEnd.toISOString(),
    periodSource: subscription ? period.periodSource : "none",
    packs: MINUTE_PACKS,
  };
}

async function markPurchasePaid(purchaseId: string, sessionId?: string | null) {
  const existing = await prisma.aiMinutePurchase.findUnique({ where: { id: purchaseId } });
  if (!existing) return null;
  if (existing.status === "paid") return existing;

  return prisma.aiMinutePurchase.update({
    where: { id: purchaseId },
    data: {
      status: "paid",
      paidAt: new Date(),
      ...(sessionId && !existing.stripeCheckoutSessionId
        ? { stripeCheckoutSessionId: sessionId }
        : {}),
    },
  });
}

export async function createMinutePackCheckout(
  doctorUserId: string,
  packId: string,
  returnOrigin?: string,
) {
  const pack = packById(packId);
  const user = await prisma.user.findUnique({ where: { id: doctorUserId } });
  if (!user || user.role !== "DOCTOR") {
    throw new AppError(403, "Only doctors can purchase AI call minutes.");
  }

  if (!isStripeConfigured()) {
    throw new AppError(503, "Stripe is not configured yet.");
  }

  const stripe = getStripe();
  const customerId = await ensureStripeCustomerForUser(user);
  const origin = resolveCheckoutReturnOrigin(returnOrigin);

  const purchase = await prisma.aiMinutePurchase.create({
    data: {
      doctorUserId,
      packId: pack.id,
      minutes: pack.minutes,
      amountCents: pack.amountCents,
      currency: "usd",
      status: "pending",
      mode: "stripe",
    },
  });

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer: customerId,
    client_reference_id: doctorUserId,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: pack.amountCents,
          product_data: {
            name: `AI call minutes — ${pack.label}`,
            description: `${pack.minutes} extra AI receptionist call minutes`,
          },
        },
      },
    ],
    success_url: `${origin}/doctor/subscription?minutes_paid=${purchase.id}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/doctor/subscription?minutes_cancel=1`,
    metadata: {
      kind: "ai_minute_pack",
      purchase_id: purchase.id,
      userId: doctorUserId,
      pack_id: pack.id,
      minutes: String(pack.minutes),
    },
  });

  if (!session.url) {
    throw new AppError(502, "Stripe did not return a checkout URL");
  }

  await prisma.aiMinutePurchase.update({
    where: { id: purchase.id },
    data: { stripeCheckoutSessionId: session.id },
  });

  return {
    purchaseId: purchase.id,
    sessionId: session.id,
    url: session.url,
    pack,
  };
}

export async function claimMinutePackPurchase(input: {
  doctorUserId: string;
  purchaseId?: string;
  sessionId?: string;
}) {
  const purchase =
    (input.purchaseId
      ? await prisma.aiMinutePurchase.findUnique({ where: { id: input.purchaseId } })
      : null) ||
    (input.sessionId
      ? await prisma.aiMinutePurchase.findFirst({
          where: { stripeCheckoutSessionId: input.sessionId },
        })
      : null);

  if (!purchase) throw new AppError(404, "Minute purchase not found.");
  if (purchase.doctorUserId !== input.doctorUserId) {
    throw new AppError(403, "This minute purchase does not belong to your account.");
  }
  if (purchase.status === "paid") {
    return {
      purchase,
      balance: await getMinutesBalance(input.doctorUserId),
      alreadyPaid: true,
    };
  }

  if (!isStripeConfigured()) {
    throw new AppError(503, "Stripe is not configured yet.");
  }

  const stripe = getStripe();
  const sessionId = input.sessionId || purchase.stripeCheckoutSessionId;
  if (!sessionId) {
    throw new AppError(400, "Missing Stripe checkout session for this purchase.");
  }

  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const paid =
    session.payment_status === "paid" || session.payment_status === "no_payment_required";
  if (session.status !== "complete" || !paid) {
    throw new AppError(402, "Payment is not complete yet.");
  }

  const owner = session.metadata?.userId || session.client_reference_id || "";
  if (owner && owner !== input.doctorUserId) {
    throw new AppError(403, "This checkout does not belong to your account.");
  }

  const updated = await markPurchasePaid(purchase.id, session.id);
  return {
    purchase: updated,
    balance: await getMinutesBalance(input.doctorUserId),
    alreadyPaid: false,
  };
}

/** Idempotent: only flips pending → paid for minute-pack checkout sessions. */
export async function handleMinutePackCheckoutCompleted(session: Stripe.Checkout.Session) {
  const kind = session.metadata?.kind;
  const purchaseId = session.metadata?.purchase_id?.trim();
  if (kind !== "ai_minute_pack" && !purchaseId) return false;

  const paid =
    session.payment_status === "paid" || session.payment_status === "no_payment_required";
  if (session.status !== "complete" || !paid) return true;

  if (purchaseId) {
    const byId = await prisma.aiMinutePurchase.findUnique({ where: { id: purchaseId } });
    if (byId && byId.status === "pending") {
      await prisma.aiMinutePurchase.update({
        where: { id: byId.id },
        data: {
          status: "paid",
          paidAt: new Date(),
          stripeCheckoutSessionId: session.id,
        },
      });
      return true;
    }
    if (byId?.status === "paid") return true;
  }

  const bySession = await prisma.aiMinutePurchase.findFirst({
    where: { stripeCheckoutSessionId: session.id },
  });
  if (bySession && bySession.status === "pending") {
    await markPurchasePaid(bySession.id, session.id);
  }
  return true;
}
