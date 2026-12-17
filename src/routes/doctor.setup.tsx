import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ClinicLocationMap } from "@/components/doctor/ClinicLocationMap";
import { Button, Field, Input } from "@/components/ui/primitives";
import {
  ApiError,
  doctorClinicApi,
  formatApiError,
  type ApiClinicHourDay,
  type ApiClinicType,
} from "@/lib/api";
import { readPendingPlan } from "@/lib/plan-selection";
import { patchSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { ArrowLeft, ArrowRight, Building2, Check, MapPin, Stethoscope } from "lucide-react";

export const Route = createFileRoute("/doctor/setup")({
  head: () => ({
    meta: [
      { title: "Clinic setup — AI Receptionist" },
      {
        name: "description",
        content: "Set up your clinic profile, hours, and location for the AI receptionist.",
      },
    ],
  }),
  component: DoctorClinicSetupPage,
});

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const CLINIC_TYPE_OPTIONS: {
  value: ApiClinicType;
  label: string;
  description: string;
}[] = [
  {
    value: "physical",
    label: "Physical",
    description: "In-person visits at a clinic location",
  },
  {
    value: "virtual",
    label: "Virtual",
    description: "Telehealth / remote visits only",
  },
  {
    value: "both",
    label: "Both",
    description: "In-person and virtual visits",
  },
];

const DEFAULT_CLINIC_NAME = "Northgate Medical Centre";

function emptyHours(): ApiClinicHourDay[] {
  return WEEKDAYS.map((day) => ({
    day,
    closed: day === "Saturday" || day === "Sunday",
    openTime: "09:00",
    closeTime: "17:00",
  }));
}

type SetupStep = 1 | 2 | 3;

function DoctorClinicSetupPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<SetupStep>(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [fullName, setFullName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [clinic, setClinic] = useState(DEFAULT_CLINIC_NAME);
  const [fee, setFee] = useState("");
  const [experienceYears, setExperienceYears] = useState("");

  const [clinicType, setClinicType] = useState<ApiClinicType>("physical");
  const [clinicHours, setClinicHours] = useState<ApiClinicHourDay[]>(() => emptyHours());

  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [addressCity, setAddressCity] = useState("");
  const [addressState, setAddressState] = useState("");
  const [addressPostalCode, setAddressPostalCode] = useState("");
  const [addressCountry, setAddressCountry] = useState("United States");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);

  const needsAddress = clinicType === "physical" || clinicType === "both";
  const totalSteps = needsAddress ? 3 : 2;

  const progressLabel = useMemo(() => {
    if (step === 1) return "Practice details";
    if (step === 2) return "Clinic type & hours";
    return "Location";
  }, [step]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError("");
      try {
        const result = await doctorClinicApi.getOnboarding();
        if (cancelled) return;
        const profile = result.profile;
        const kb = result.knowledgeBase;
        setFullName(profile.fullName || "");
        setSpecialty(profile.specialty?.trim() && profile.specialty !== "Unspecified" ? profile.specialty : "");
        setClinic(profile.clinic?.trim() || result.defaults.clinicName || DEFAULT_CLINIC_NAME);
        setFee(profile.fee || "");
        setExperienceYears(
          profile.experienceYears != null && profile.experienceYears > 0
            ? String(profile.experienceYears)
            : "",
        );
        setClinicType(kb.clinicType || "physical");
        setClinicHours(
          kb.clinicHours?.length ? kb.clinicHours.map((row) => ({ ...row })) : result.defaults.clinicHours,
        );
        setAddressLine1(kb.address.line1 || "");
        setAddressLine2(kb.address.line2 || "");
        setAddressCity(kb.address.city || "");
        setAddressState(kb.address.state || "");
        setAddressPostalCode(kb.address.postalCode || "");
        setAddressCountry(kb.address.country || "United States");
        setLatitude(kb.latitude);
        setLongitude(kb.longitude);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 402) {
          const pending = readPendingPlan();
          if (pending?.plan) {
            await navigate({ to: "/doctor/onboarding", replace: true });
            return;
          }
          window.location.assign("/#pricing");
          return;
        }
        setError(formatApiError(err, "Unable to load clinic setup."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  function updateHour(day: string, patch: Partial<ApiClinicHourDay>) {
    setClinicHours((prev) => prev.map((row) => (row.day === day ? { ...row, ...patch } : row)));
  }

  function validateStep(current: SetupStep): string | null {
    if (current === 1) {
      if (fullName.trim().length < 2) return "Enter the doctor’s full name.";
      if (!specialty.trim()) return "Specialty is required.";
      if (!clinic.trim()) return "Clinic name is required.";
      if (!fee.trim()) return "Consultation fee is required.";
      const years =
        experienceYears.trim() === "" ? Number.NaN : Number(experienceYears);
      if (!Number.isFinite(years) || years < 0 || years > 80) {
        return "Enter years of experience between 0 and 80.";
      }
      return null;
    }
    if (current === 2) {
      for (const row of clinicHours) {
        if (row.closed) continue;
        if (row.openTime >= row.closeTime) {
          return `${row.day}: opening time must be before closing time.`;
        }
      }
      return null;
    }
    if (!addressLine1.trim()) return "Street address is required.";
    if (!addressCity.trim()) return "City is required.";
    return null;
  }

  function goNext() {
    const message = validateStep(step);
    if (message) {
      setError(message);
      return;
    }
    setError("");
    if (step === 1) {
      setStep(2);
      return;
    }
    if (step === 2 && needsAddress) {
      setStep(3);
      return;
    }
    void submit();
  }

  function goBack() {
    setError("");
    if (step === 3) setStep(2);
    else if (step === 2) setStep(1);
  }

  async function submit() {
    const stepToValidate: SetupStep = needsAddress ? 3 : 2;
    const message = validateStep(stepToValidate);
    if (message) {
      setError(message);
      return;
    }

    setSaving(true);
    setError("");
    try {
      const result = await doctorClinicApi.completeOnboarding({
        fullName: fullName.trim(),
        specialty: specialty.trim(),
        clinic: clinic.trim(),
        fee: fee.trim(),
        experienceYears: Math.floor(Number(experienceYears)),
        clinicType,
        clinicHours,
        address: needsAddress
          ? {
              line1: addressLine1.trim(),
              line2: addressLine2.trim(),
              city: addressCity.trim(),
              state: addressState.trim(),
              postalCode: addressPostalCode.trim(),
              country: addressCountry.trim(),
            }
          : {
              line1: "",
              line2: "",
              city: "",
              state: "",
              postalCode: "",
              country: "",
            },
        latitude: needsAddress ? latitude : null,
        longitude: needsAddress ? longitude : null,
        directions: "",
      });

      patchSession({ name: result.profile.fullName });
      window.dispatchEvent(new Event("doctor-access-refresh"));
      await navigate({ to: "/doctor", search: { checkout: "success" }, replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        const pending = readPendingPlan();
        if (pending?.plan) {
          await navigate({ to: "/doctor/onboarding", replace: true });
          return;
        }
        window.location.assign("/#pricing");
        return;
      }
      setError(formatApiError(err, "Unable to complete clinic setup."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="clinic-setup min-h-dvh bg-gradient-to-b from-muted via-card to-secondary">
      <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-8">
          <img
            src="/images/apexrcm-logo.svg"
            alt="ApexRCM Services"
            className="mb-4 h-9 w-auto"
            width={160}
            height={36}
          />
          <p className="font-body text-[12px] font-semibold uppercase tracking-[0.14em] text-accent-foreground">
            Clinic onboarding
          </p>
          <h1 className="mt-2 font-heading text-[28px] font-bold tracking-tight text-primary">
            Set up your clinic
          </h1>
          <p className="mt-1.5 font-body text-[14px] font-normal text-muted-foreground">
            These details fill My Clinic automatically. You can edit them anytime after you open the
            dashboard.
          </p>

          <div className="mt-6 flex items-center gap-2">
            {Array.from({ length: totalSteps }, (_, index) => {
              const n = (index + 1) as SetupStep;
              const active = step === n;
              const done = step > n;
              return (
                <div key={n} className="flex flex-1 items-center gap-2">
                  <div
                    className={cn(
                      "grid size-8 place-items-center rounded-full font-body text-[12px] font-bold",
                      done
                        ? "bg-success text-success-foreground"
                        : active
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {done ? <Check className="size-4 text-white" strokeWidth={2.5} /> : n}
                  </div>
                  {index < totalSteps - 1 ? (
                    <div
                      className={cn(
                        "h-0.5 flex-1 rounded-full",
                        step > n ? "bg-success" : "bg-muted",
                      )}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
          <p className="mt-3 font-body text-[13px] font-medium text-muted-foreground">
            Step {Math.min(step, totalSteps)} of {totalSteps} — {progressLabel}
          </p>
        </div>

        {error ? (
          <div className="mb-4 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 font-body text-sm text-destructive">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="rounded-2xl border border-border bg-card px-5 py-10 text-center font-body text-sm text-muted-foreground">
            Loading clinic setup…
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            {step === 1 ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Stethoscope className="size-4 text-primary" />
                  <h2 className="font-heading text-[16px] font-bold text-primary">Practice details</h2>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Doctor name">
                    <Input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Dr. Jane Smith"
                      autoFocus
                    />
                  </Field>
                  <Field label="Specialty">
                    <Input
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      placeholder="General Practice"
                    />
                  </Field>
                  <Field
                    label="Clinic name"
                    hint="Default starter name — change it to your real clinic."
                  >
                    <Input value={clinic} onChange={(e) => setClinic(e.target.value)} />
                  </Field>
                  <Field label="Consultation fee" hint="Shown to patients and the AI receptionist.">
                    <Input
                      value={fee}
                      onChange={(e) => setFee(e.target.value)}
                      placeholder="$80"
                    />
                  </Field>
                  <Field label="Years of experience">
                    <Input
                      type="number"
                      min={0}
                      max={80}
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      placeholder="0 years"
                    />
                  </Field>
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-5">
                <div className="flex items-center gap-2">
                  <Building2 className="size-4 text-primary" />
                  <h2 className="font-heading text-[16px] font-bold text-primary">
                    Clinic type & open hours
                  </h2>
                </div>
                <Field label="How do patients visit you?">
                  <div className="grid gap-2 sm:grid-cols-3">
                    {CLINIC_TYPE_OPTIONS.map((option) => {
                      const selected = clinicType === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setClinicType(option.value)}
                          className={cn(
                            "clinic-setup-option rounded-xl border px-3.5 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                            selected
                              ? "border-success bg-accent ring-2 ring-success/20"
                              : "border-border bg-card hover:border-success/40",
                          )}
                        >
                          <p className="font-heading text-[13.5px] font-bold text-primary">
                            {option.label}
                          </p>
                          <p className="mt-0.5 font-body text-[12px] font-normal text-muted-foreground">
                            {option.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </Field>

                <div>
                  <p className="font-body text-[12.5px] font-semibold text-foreground">
                    Clinic open hours
                  </p>
                  <p className="mt-0.5 font-body text-[12px] font-normal text-muted-foreground">
                    When the clinic is open for callers. Bookable appointment slots are set later under
                    Availability.
                  </p>
                  <div className="mt-3 overflow-hidden rounded-xl border border-border">
                    <div className="divide-y divide-border">
                      {clinicHours.map((row) => (
                        <div
                          key={row.day}
                          className="flex flex-col gap-3 px-3 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:px-4"
                        >
                          <p className="w-full font-body text-[13px] font-semibold text-foreground sm:w-24">
                            {row.day}
                          </p>
                          <label className="inline-flex items-center gap-2 font-body text-[12.5px] font-semibold text-foreground">
                            <input
                              type="checkbox"
                              checked={row.closed}
                              onChange={(e) => updateHour(row.day, { closed: e.target.checked })}
                              className="clinic-setup-check size-4 rounded border-border"
                            />
                            Closed
                          </label>
                          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:gap-3">
                            <Input
                              type="time"
                              value={row.openTime}
                              disabled={row.closed}
                              onChange={(e) => updateHour(row.day, { openTime: e.target.value })}
                              className="h-10 w-full max-w-none shrink-0 px-2.5 sm:w-[11.5rem]"
                            />
                            <span className="font-body text-[12px] text-muted-foreground">to</span>
                            <Input
                              type="time"
                              value={row.closeTime}
                              disabled={row.closed}
                              onChange={(e) => updateHour(row.day, { closeTime: e.target.value })}
                              className="h-10 w-full max-w-none shrink-0 px-2.5 sm:w-[11.5rem]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <MapPin className="size-4 text-primary" />
                  <h2 className="font-heading text-[16px] font-bold text-primary">Clinic location</h2>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Field label="Address line 1">
                      <Input
                        value={addressLine1}
                        onChange={(e) => setAddressLine1(e.target.value)}
                        placeholder="123 Main Street"
                        autoFocus
                      />
                    </Field>
                  </div>
                  <div className="sm:col-span-2">
                    <Field label="Address line 2">
                      <Input
                        value={addressLine2}
                        onChange={(e) => setAddressLine2(e.target.value)}
                        placeholder="Suite 200"
                      />
                    </Field>
                  </div>
                  <Field label="City">
                    <Input value={addressCity} onChange={(e) => setAddressCity(e.target.value)} />
                  </Field>
                  <Field label="State / province">
                    <Input value={addressState} onChange={(e) => setAddressState(e.target.value)} />
                  </Field>
                  <Field label="Postal code">
                    <Input
                      value={addressPostalCode}
                      onChange={(e) => setAddressPostalCode(e.target.value)}
                    />
                  </Field>
                  <Field label="Country">
                    <Input
                      value={addressCountry}
                      onChange={(e) => setAddressCountry(e.target.value)}
                    />
                  </Field>
                </div>
                <ClinicLocationMap
                  latitude={latitude}
                  longitude={longitude}
                  onCoordsChange={(coords) => {
                    setLatitude(coords?.lat ?? null);
                    setLongitude(coords?.lng ?? null);
                  }}
                  onAddressFromPlace={(parts) => {
                    if (parts.line1) setAddressLine1(parts.line1);
                    if (parts.line2) setAddressLine2(parts.line2);
                    if (parts.city) setAddressCity(parts.city);
                    if (parts.state) setAddressState(parts.state);
                    if (parts.postalCode) setAddressPostalCode(parts.postalCode);
                    if (parts.country) setAddressCountry(parts.country);
                  }}
                />
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
              <Button
                type="button"
                variant="outline"
                onClick={goBack}
                disabled={step === 1 || saving}
                className={cn(
                  "border-border bg-card font-body font-semibold text-foreground",
                  step === 1 && "opacity-40",
                )}
              >
                <ArrowLeft className="size-4" />
                Back
              </Button>
              <Button
                type="button"
                onClick={() => void goNext()}
                disabled={saving || loading}
                className="font-body font-semibold"
              >
                {saving ? (
                  "Saving…"
                ) : step === totalSteps || (step === 2 && !needsAddress) ? (
                  "Finish & open dashboard"
                ) : (
                  <>
                    Continue
                    <ArrowRight className="size-4" />
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
