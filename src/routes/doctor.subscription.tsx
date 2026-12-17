import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, PhoneCall } from "lucide-react";
import { Badge, Button, EmptyNote, PageHeader, Panel, SectionLabel } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import {
  doctorSubscriptionApi,
  formatApiError,
  type ApiMinutePack,
  type ApiMinutesBalance,
  type ApiSubscription,
  type ApiSubscriptionPlan,
} from "@/lib/api";

export const Route = createFileRoute("/doctor/subscription")({
  validateSearch: (search: Record<string, unknown>) => ({
    checkout: typeof search.checkout === "string" ? search.checkout : undefined,
    minutes_paid: typeof search.minutes_paid === "string" ? search.minutes_paid : undefined,
    minutes_cancel: search.minutes_cancel === "1" || search.minutes_cancel === 1 ? ("1" as const) : undefined,
    session_id: typeof search.session_id === "string" ? search.session_id : undefined,
  }),
  head: () => ({
    meta: [{ title: "Plans — Doctor portal" }],
  }),
  component: DoctorSubscriptionPage,
});

function formatDate(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function formatMinutes(value: number) {
  return value.toLocaleString();
}

function DoctorSubscriptionPage() {
  const search = Route.useSearch();
  const [plans, setPlans] = useState<ApiSubscriptionPlan[]>([]);
  const [subscription, setSubscription] = useState<ApiSubscription | null>(null);
  const [minutes, setMinutes] = useState<ApiMinutesBalance | null>(null);
  const [packs, setPacks] = useState<ApiMinutePack[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [mine, catalog, minutesResult] = await Promise.all([
        doctorSubscriptionApi.getMine(),
        doctorSubscriptionApi.listPlans(),
        doctorSubscriptionApi.getMinutes().catch(() => null),
      ]);
      setSubscription(mine.subscription);
      setPlans(catalog.plans);
      if (minutesResult?.balance) {
        setMinutes(minutesResult.balance);
        setPacks(minutesResult.balance.packs?.length ? minutesResult.balance.packs : []);
      } else {
        const packCatalog = await doctorSubscriptionApi.listMinutePacks().catch(() => null);
        setPacks(packCatalog?.packs ?? []);
      }
      if (!catalog.stripeConfigured) {
        setError("Billing is not configured yet. Ask Super Admin to add Stripe test keys.");
      }
    } catch (err) {
      setError(formatApiError(err, "Unable to load plans."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (search.checkout === "success") {
      setNotice("Checkout complete. Your plan status will update shortly.");
    }
    if (search.checkout === "cancelled") {
      setError("Checkout was cancelled. You can choose a plan again when you are ready.");
    }
    if (search.minutes_cancel === "1") {
      setError("Minute top-up checkout was cancelled. Your balance was not changed.");
    }
  }, [search.checkout, search.minutes_cancel]);

  useEffect(() => {
    if (!search.minutes_paid && !search.session_id) return;
    let cancelled = false;
    void (async () => {
      try {
        const result = await doctorSubscriptionApi.claimMinutes({
          purchaseId: search.minutes_paid,
          sessionId: search.session_id,
        });
        if (cancelled) return;
        setMinutes(result.balance);
        setPacks(result.balance.packs ?? []);
        setNotice(result.message || "Minutes added to your account.");
        setError("");
        window.history.replaceState({}, "", "/doctor/subscription");
      } catch (err) {
        if (!cancelled) {
          setError(formatApiError(err, "Unable to confirm minute purchase."));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [search.minutes_paid, search.session_id]);

  const planActive =
    subscription != null && ["ACTIVE", "TRIALING"].includes(subscription.status);

  const includedMinutes = minutes?.includedMinutes ?? 0;
  const purchasedMinutes = minutes?.purchasedMinutes ?? 0;
  const usedMinutes = minutes?.usedMinutes ?? 0;
  const remainingMinutes = minutes?.remainingMinutes ?? 0;
  const billingPeriodLabel =
    minutes?.periodStart || minutes?.periodEnd
      ? `${formatDate(minutes.periodStart)} – ${formatDate(minutes.periodEnd)}`
      : subscription?.currentPeriodStart || subscription?.currentPeriodEnd
        ? `${formatDate(subscription.currentPeriodStart)} – ${formatDate(subscription.currentPeriodEnd)}`
        : "—";

  async function startCheckout(planId: string) {
    setBusyId(planId);
    setError("");
    setNotice("");
    try {
      const result = await doctorSubscriptionApi.checkout(planId, window.location.origin);
      window.location.assign(result.checkout.url);
    } catch (err) {
      setError(formatApiError(err, "Unable to start Stripe checkout."));
      setBusyId("");
    }
  }

  async function buyTopUp(pack: ApiMinutePack) {
    setBusyId(pack.id);
    setError("");
    setNotice("");
    try {
      const result = await doctorSubscriptionApi.checkoutMinutes(pack.id, window.location.origin);
      window.location.assign(result.checkout.url);
    } catch (err) {
      setError(formatApiError(err, "Unable to start minute top-up checkout."));
      setBusyId("");
    }
  }

  return (
    <>
      <PageHeader
        title="Your plans"
        description={
          planActive
            ? "Your plan is active. Billing and renewal dates stay in sync with Stripe."
            : "Compare plans below and choose the one that fits your clinic."
        }
      />

      {error ? <p className="mb-4 text-sm text-destructive">{error}</p> : null}
      {notice ? <p className="mb-4 text-sm text-primary">{notice}</p> : null}

      {loading ? (
        <EmptyNote>Loading plans…</EmptyNote>
      ) : (
        <>
          <Panel className="mb-6 p-4">
            <SectionLabel>Current plan</SectionLabel>
            {subscription ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Plan</p>
                  <p className="font-medium">{subscription.planName}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Amount</p>
                  <p className="font-medium">
                    {subscription.amountLabel} / {subscription.billingCycleLabel.toLowerCase()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <Badge tone={subscription.status === "ACTIVE" || subscription.status === "TRIALING" ? "success" : "warning"}>
                    {subscription.statusLabel}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Next billing</p>
                  <p className="font-medium">{formatDate(subscription.currentPeriodEnd)}</p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                You do not have a plan yet. Select one below to continue.
              </p>
            )}
          </Panel>

          <Panel className="mb-6 space-y-5 p-4">
            <div>
              <div className="flex items-center gap-2">
                <PhoneCall className="size-4 text-[#21468F]" />
                <SectionLabel>AI Call Minutes</SectionLabel>
              </div>
              <p className="mt-1 text-[12.5px] text-muted-foreground">
                Included minutes follow your active plan. Used minutes come from AI receptionist call
                duration in this billing period. Purchased top-ups stay on your account.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-xl border border-border/80 bg-muted/20 px-3.5 py-3">
                <p className="text-xs text-muted-foreground">Included Minutes</p>
                <p className="mt-1 text-[18px] font-semibold tracking-tight text-foreground">
                  {formatMinutes(includedMinutes)}
                </p>
              </div>
              <div className="rounded-xl border border-border/80 bg-muted/20 px-3.5 py-3">
                <p className="text-xs text-muted-foreground">Purchased Minutes</p>
                <p className="mt-1 text-[18px] font-semibold tracking-tight text-foreground">
                  {formatMinutes(purchasedMinutes)}
                </p>
              </div>
              <div className="rounded-xl border border-border/80 bg-muted/20 px-3.5 py-3">
                <p className="text-xs text-muted-foreground">Used Minutes</p>
                <p className="mt-1 text-[18px] font-semibold tracking-tight text-foreground">
                  {formatMinutes(usedMinutes)}
                </p>
              </div>
              <div className="rounded-xl border border-border/80 bg-muted/20 px-3.5 py-3">
                <p className="text-xs text-muted-foreground">Remaining Minutes</p>
                <p className="mt-1 text-[18px] font-semibold tracking-tight text-foreground">
                  {formatMinutes(remainingMinutes)}
                </p>
              </div>
              <div className="rounded-xl border border-border/80 bg-muted/20 px-3.5 py-3 sm:col-span-2 lg:col-span-1">
                <p className="text-xs text-muted-foreground">Billing Period</p>
                <p className="mt-1 text-[13.5px] font-semibold leading-snug text-foreground">
                  {billingPeriodLabel}
                </p>
              </div>
            </div>

            <div className="border-t border-border/70 pt-5">
              <p className="text-sm font-semibold text-foreground">Need More Minutes? Buy a Top-up Pack</p>
              <p className="mt-1 text-[12.5px] text-muted-foreground">
                One-time Stripe purchases. Plan subscription pricing stays the same.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {(packs.length
                  ? packs
                  : [
                      { id: "300" as const, minutes: 300, amountCents: 6000, label: "300 minutes", priceLabel: "$60" },
                      { id: "500" as const, minutes: 500, amountCents: 10000, label: "500 minutes", priceLabel: "$100" },
                      { id: "1000" as const, minutes: 1000, amountCents: 17000, label: "1,000 minutes", priceLabel: "$170" },
                      { id: "2000" as const, minutes: 2000, amountCents: 30000, label: "2,000 minutes", priceLabel: "$300" },
                    ]
                ).map((pack) => (
                  <div
                    key={pack.id}
                    className="flex flex-col rounded-xl border border-border/80 bg-card p-4 ring-1 ring-slate-200/80"
                  >
                    <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                      Top-up
                    </p>
                    <p className="mt-1 text-[20px] font-semibold tracking-tight text-foreground">
                      {formatMinutes(pack.minutes)}
                    </p>
                    <p className="text-[12.5px] text-muted-foreground">AI call minutes</p>
                    <p className="mt-2 text-sm font-semibold text-foreground">{pack.priceLabel}</p>
                    <Button
                      className="mt-4"
                      variant="outline"
                      disabled={Boolean(busyId)}
                      onClick={() => void buyTopUp(pack)}
                    >
                      {busyId === pack.id ? "Redirecting…" : `Buy ${pack.label}`}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </Panel>

          {!plans.length ? (
            <EmptyNote>No plans are available yet. Super Admin can publish them from Billing.</EmptyNote>
          ) : (
            <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {plans.map((plan) => {
                const current = subscription?.planId === plan.id && ["ACTIVE", "TRIALING", "PAST_DUE"].includes(subscription.status);
                return (
                  <Panel
                    key={plan.id}
                    className={cn(
                      "flex flex-col p-5 ring-1 ring-slate-300",
                      current && "ring-2 ring-[#51BFA7]",
                    )}
                  >
                    <p className="text-sm font-semibold">{plan.name}</p>
                    <p className="mt-1 text-2xl font-semibold">{plan.amountLabel}</p>
                    <p className="text-xs text-muted-foreground">per {plan.billingCycleLabel.toLowerCase().replace("ly", "")}</p>
                    <p className="mt-3 text-sm text-muted-foreground">{plan.description || "Clinic plan"}</p>
                    <ul className="mt-4 flex-1 space-y-2.5 text-sm">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <span
                            className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full text-white"
                            style={{ background: "linear-gradient(135deg, #10B981, #059669)" }}
                          >
                            <Check className="size-2.5" strokeWidth={3} />
                          </span>
                          <span className="leading-snug text-foreground">{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="mt-5"
                      disabled={Boolean(busyId) || current}
                      onClick={() => void startCheckout(plan.id)}
                    >
                      {current ? "Current plan" : busyId === plan.id ? "Redirecting…" : "Choose plan"}
                    </Button>
                  </Panel>
                );
              })}
            </div>
          )}
        </>
      )}
    </>
  );
}
