/**
 * Ensure Starter / Growth / Pilot plans exist in Stripe + DB
 * so landing page CTAs can open checkout for monthly/yearly.
 */
import "dotenv/config";

async function main() {
  const { prisma } = await import("../src/lib/prisma.js");
  const { isStripeConfigured } = await import("../src/lib/stripe.js");
  const { ensureLandingPlans } = await import("../src/services/ensure-landing-plans.service.js");

  if (!isStripeConfigured()) {
    console.error("STRIPE_SECRET_KEY missing in backend/.env");
    process.exit(1);
  }

  await ensureLandingPlans();
  const plans = await prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { amountCents: "asc" }],
    select: {
      name: true,
      billingCycle: true,
      amountCents: true,
      stripePriceId: true,
    },
  });
  for (const plan of plans) {
    console.log(
      `${plan.name} ${plan.billingCycle} → ${plan.stripePriceId} ($${plan.amountCents / 100})`,
    );
  }
  console.log("Landing plans ready.");
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
