import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  pickMatchingLandingPlan,
  planNameMatchesLandingSlug,
  resolveLandingBillingCycle,
} from "./landing-plans.js";

describe("landing plan matching", () => {
  it("matches exact and prefixed catalog names", () => {
    assert.equal(planNameMatchesLandingSlug("Starter", "starter"), true);
    assert.equal(planNameMatchesLandingSlug("Starter (Monthly)", "starter"), true);
    assert.equal(planNameMatchesLandingSlug("Growth Plan", "growth"), true);
    assert.equal(planNameMatchesLandingSlug("Professional", "growth"), true);
    assert.equal(planNameMatchesLandingSlug("Pilot", "pilot"), true);
    assert.equal(planNameMatchesLandingSlug("Enterprise", "growth"), false);
    assert.equal(planNameMatchesLandingSlug("non-starter", "starter"), false);
  });

  it("picks the correct billing cycle row", () => {
    const plans = [
      { id: "1", name: "Starter (Monthly)", billingCycle: "MONTHLY" as const, sortOrder: 1 },
      { id: "2", name: "Starter (Yearly)", billingCycle: "YEARLY" as const, sortOrder: 2 },
      { id: "3", name: "Professional", billingCycle: "MONTHLY" as const, sortOrder: 3 },
      { id: "4", name: "Pilot Locked", billingCycle: "YEARLY" as const, sortOrder: 4 },
    ];
    assert.equal(pickMatchingLandingPlan(plans, "starter", "MONTHLY")?.id, "1");
    assert.equal(pickMatchingLandingPlan(plans, "starter", "YEARLY")?.id, "2");
    assert.equal(pickMatchingLandingPlan(plans, "growth", "MONTHLY")?.id, "3");
    assert.equal(pickMatchingLandingPlan(plans, "pilot", "MONTHLY")?.id, "4");
  });

  it("forces pilot to yearly billing", () => {
    assert.equal(resolveLandingBillingCycle("pilot", "monthly"), "YEARLY");
    assert.equal(resolveLandingBillingCycle("starter", "yearly"), "YEARLY");
    assert.equal(resolveLandingBillingCycle("growth", "month"), "MONTHLY");
  });
});
