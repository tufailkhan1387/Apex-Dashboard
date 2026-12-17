import { createFileRoute, Outlet, redirect, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { ApiError, doctorSubscriptionApi, type ApiDoctorAccess } from "@/lib/api";
import { DoctorAccessContext } from "@/lib/doctor-access";
import { clearSession, getSession, type Session } from "@/lib/session";

export const Route = createFileRoute("/doctor")({
  // Auth + access gate read localStorage / browser APIs — keep this tree client-only.
  ssr: false,
  beforeLoad: () => {
    if (typeof window === "undefined") return;
    const session = getSession();
    if (!session?.token || session.role !== "doctor") {
      throw redirect({ to: "/login" });
    }
  },
  component: DoctorLayout,
});

const CLINICAL_PREFIXES = [
  "/doctor/appointments",
  "/doctor/schedule",
  "/doctor/notifications",
  "/doctor/patients",
  "/doctor/voice-calls",
  "/doctor/records",
  "/doctor/activity",
  "/doctor/team",
];

const APPOINTMENT_NAV_CHILDREN = [
  { to: "/doctor/appointments/", label: "All Appointments" },
  { to: "/doctor/appointments/new", label: "New" },
  { to: "/doctor/appointments/pending", label: "Pending" },
  { to: "/doctor/appointments/confirmed", label: "Confirmed" },
  { to: "/doctor/appointments/completed", label: "Completed" },
  { to: "/doctor/appointments/cancelled", label: "Cancelled" },
  { to: "/doctor/appointments/follow-ups", label: "Follow-Up Appointments" },
] as const;

function isClinicalPath(pathname: string) {
  return CLINICAL_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function DoctorLayout() {
  const router = useRouter();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // Start null so the first client render never disagrees with a server/shell pass
  // that cannot read localStorage. Session is applied in the effect below.
  const [session, setSession] = useState<Session | null>(null);
  const [access, setAccess] = useState<ApiDoctorAccess | null>(null);
  const [gateError, setGateError] = useState("");

  useEffect(() => {
    const current = getSession();
    if (!current?.token || current.role !== "doctor") {
      void router.navigate({ to: "/login" });
      return;
    }
    setSession(current);
  }, [router]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    async function resolveAccess() {
      setGateError("");
      try {
        const params = new URLSearchParams(window.location.search);
        const sessionId = params.get("session_id");
        if (sessionId) {
          const confirmed = await doctorSubscriptionApi.confirm(sessionId);
          if (cancelled) return;
          setAccess(confirmed.access);
          if (!confirmed.access.profileComplete) {
            await router.navigate({
              to: "/doctor/setup",
              replace: true,
            });
            return;
          }
          await router.navigate({
            to: "/doctor",
            search: { checkout: "success" },
            replace: true,
          });
          return;
        }

        const result = await doctorSubscriptionApi.access();
        if (cancelled) return;
        const next = result.access;
        setAccess(next);
        const path = window.location.pathname;
        const onClinicSetup = path === "/doctor/setup";
        const onOnboarding = path === "/doctor/onboarding";

        // Incomplete clinic setup → force wizard. Stripe checkout launcher stays allowed.
        if (!next.profileComplete) {
          if (onOnboarding || onClinicSetup) return;
          await router.navigate({
            to: "/doctor/setup",
            replace: true,
          });
          return;
        }

        if (path === "/doctor/onboarding" || path === "/doctor/setup") {
          await router.navigate({ to: "/doctor", search: { checkout: undefined }, replace: true });
          return;
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          clearSession();
          await router.navigate({ to: "/login" });
          return;
        }
        setGateError(err instanceof Error ? err.message : "Unable to check enrollment.");
      }
    }

    void resolveAccess();
    function refreshSession() {
      const current = getSession();
      if (current) setSession(current);
    }
    function refreshAccess() {
      void resolveAccess();
    }
    window.addEventListener("session-updated", refreshSession);
    window.addEventListener("doctor-access-refresh", refreshAccess);
    return () => {
      cancelled = true;
      window.removeEventListener("session-updated", refreshSession);
      window.removeEventListener("doctor-access-refresh", refreshAccess);
    };
  }, [router, session, pathname]);

  if (!session) return null;

  if (!access) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8 text-sm text-muted-foreground">
        {gateError || "Checking your enrollment…"}
      </div>
    );
  }

  const onCheckoutLauncher = pathname === "/doctor/onboarding";
  const onClinicSetup = pathname === "/doctor/setup";

  // Full-screen checkout / clinic wizard — no dashboard shell.
  if (!access.profileComplete && (onCheckoutLauncher || onClinicSetup)) {
    return (
      <DoctorAccessContext.Provider value={access}>
        <Outlet />
      </DoctorAccessContext.Provider>
    );
  }

  if (!access.profileComplete) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8 text-sm text-muted-foreground">
        Opening clinic setup…
      </div>
    );
  }

  const setupNav: NavItem[] = [
    { to: "/doctor/profile", label: "My profile", group: "" },
  ];
  const navSource = access.modules.length ? access.modules : setupNav.map((item) => ({
    id: "profile",
    label: item.label,
    to: item.to,
    group: item.group,
  }));
  const nav: NavItem[] = navSource.map((item) => {
    if (item.id === "schedule" || item.label === "Appointments") {
      return {
        to: "/doctor/appointments",
        label: "Appointments",
        group: item.group,
        children: [...APPOINTMENT_NAV_CHILDREN],
      };
    }
    if (item.id === "team" || item.label === "Users") {
      return {
        to: "/doctor/team",
        label: "Users",
        group: item.group,
        children: [{ to: "/doctor/team", label: "Team members" }],
      };
    }
    return { to: item.to, label: item.label, group: item.group };
  });
  const accountMenu = navSource
    .filter((item) => item.id === "profile" || item.label === "My profile")
    .map((item) => ({ to: item.to, label: item.label }));

  return (
    <DoctorAccessContext.Provider value={access}>
      <AppShell
        brandSuffix=""
        nav={nav}
        session={session}
        accountMenu={accountMenu}
      >
        <Outlet />
      </AppShell>
    </DoctorAccessContext.Provider>
  );
}
