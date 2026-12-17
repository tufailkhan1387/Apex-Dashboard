export type PlanSlug = "starter" | "growth" | "pilot";
export type BillingCycleSlug = "monthly" | "yearly";

export const PENDING_PLAN_KEY = "ai-receptionist-pending-plan";

const PLAN_ALIASES: Record<PlanSlug, string[]> = {
  starter: ["starter"],
  growth: ["growth", "professional"],
  pilot: ["pilot"],
};

/** Landing stores the chosen plan so Stripe checkout can open after signup. */
export function readPendingPlan(): { plan: PlanSlug; cycle: BillingCycleSlug } | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = sessionStorage.getItem(PENDING_PLAN_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { plan?: unknown; cycle?: unknown };
    const plan = parsePlanSlug(parsed.plan);
    const cycle = parseBillingCycleSlug(parsed.cycle) ?? "monthly";
    if (!plan) return undefined;
    return { plan, cycle: plan === "pilot" ? "yearly" : cycle };
  } catch {
    return undefined;
  }
}

export function clearPendingPlan() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(PENDING_PLAN_KEY);
  } catch {
    /* ignore */
  }
}

export function parsePlanSlug(value: unknown): PlanSlug | undefined {
  if (typeof value !== "string") return undefined;
  const key = value.trim().toLowerCase();
  if (key === "starter" || key === "growth" || key === "pilot") return key;
  if (key === "professional") return "growth";
  return undefined;
}

export function parseBillingCycleSlug(value: unknown): BillingCycleSlug | undefined {
  if (typeof value !== "string") return undefined;
  const key = value.trim().toLowerCase();
  if (key === "monthly" || key === "month") return "monthly";
  if (key === "yearly" || key === "year" || key === "annual") return "yearly";
  return undefined;
}

/** Match catalog names like "Starter", "Starter (Monthly)", legacy "Professional". */
export function planNameMatchesSlug(planName: string, plan: PlanSlug): boolean {
  const name = planName.trim().toLowerCase();
  if (!name) return false;
  return PLAN_ALIASES[plan].some((alias) => {
    if (name === alias) return true;
    if (!name.startsWith(alias) || name.length === alias.length) return name === alias;
    return /[\s(\-_–—/]/.test(name.charAt(alias.length));
  });
}

export function findMatchingPlanId<
  T extends { id: string; name: string; billingCycle: string },
>(plans: T[], plan: PlanSlug, cycle: BillingCycleSlug): T | undefined {
  const cycleKey = cycle === "yearly" ? "YEARLY" : "MONTHLY";
  const byName = plans.filter((row) => planNameMatchesSlug(row.name, plan));
  if (!byName.length) return undefined;

  if (plan === "pilot") {
    const yearly = byName.filter((row) => row.billingCycle.toUpperCase() === "YEARLY");
    return yearly[0] ?? byName[0];
  }

  return byName.find((row) => row.billingCycle.toUpperCase() === cycleKey);
}
