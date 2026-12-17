import { doctorSubscriptionApi } from "@/lib/api";
import {
  clearPendingPlan,
  type BillingCycleSlug,
  type PlanSlug,
} from "@/lib/plan-selection";

/** Start Stripe Checkout for a landing plan. Returns the hosted checkout URL. */
export async function startStripeCheckoutForPlan(
  plan: PlanSlug,
  cycle: BillingCycleSlug,
): Promise<string> {
  const catalog = await doctorSubscriptionApi.listPlans();
  if (!catalog.stripeConfigured) {
    throw new Error("Billing is not configured yet. Ask Super Admin to add the Stripe keys.");
  }
  const billing = plan === "pilot" ? "yearly" : cycle;
  const result = await doctorSubscriptionApi.checkoutByPlan(
    plan,
    billing,
    window.location.origin,
  );
  clearPendingPlan();
  return result.checkout.url;
}
