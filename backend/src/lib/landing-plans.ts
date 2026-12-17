import type { BillingCycle } from "@prisma/client";

export type LandingPlanSlug = "starter" | "growth" | "pilot";

const PLAN_ALIASES: Record<LandingPlanSlug, string[]> = {
  starter: ["starter"],
  growth: ["growth", "professional"],
  pilot: ["pilot"],
};

export function normalizeLandingPlanSlug(value: string): LandingPlanSlug | null {
  const key = value.trim().toLowerCase();
  if (key === "professional") return "growth";
  if (key === "starter" || key === "growth" || key === "pilot") return key;
  return null;
}

export function landingPlanDisplayName(slug: LandingPlanSlug) {
  switch (slug) {
    case "starter":
      return "Starter";
    case "growth":
      return "Growth";
    case "pilot":
      return "Pilot";
  }
}

export function resolveLandingBillingCycle(
  planSlug: LandingPlanSlug,
  cycleSlug: string,
): BillingCycle {
  if (planSlug === "pilot") return "YEARLY";
  const key = cycleSlug.trim().toLowerCase();
  if (key === "yearly" || key === "year" || key === "annual") return "YEARLY";
  return "MONTHLY";
}

/**
 * Match catalog names like "Starter", "Starter (Monthly)", "Growth Plan",
 * and legacy "Professional" → Growth. Exact / prefix only (not loose substring).
 */
export function planNameMatchesLandingSlug(planName: string, slug: LandingPlanSlug): boolean {
  const name = planName.trim().toLowerCase();
  if (!name) return false;
  return PLAN_ALIASES[slug].some((alias) => {
    if (name === alias) return true;
    if (!name.startsWith(alias) || name.length === alias.length) return name === alias;
    return /[\s(\-_–—/]/.test(name.charAt(alias.length));
  });
}

export function pickMatchingLandingPlan<
  T extends { name: string; billingCycle: BillingCycle; sortOrder?: number },
>(plans: T[], planSlug: LandingPlanSlug, cycle: BillingCycle): T | undefined {
  const byName = plans.filter((row) => planNameMatchesLandingSlug(row.name, planSlug));
  if (!byName.length) return undefined;

  if (planSlug === "pilot") {
    const yearly = byName.filter((row) => row.billingCycle === "YEARLY");
    return (yearly[0] ?? byName[0]) as T | undefined;
  }

  return byName.find((row) => row.billingCycle === cycle);
}
