import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import {
  updateDoctorProfileForDoctor,
  type DoctorProfileDto,
} from "./doctor-profile.service.js";
import {
  updateClinicKnowledgeBase,
  type ClinicHourDay,
  type ClinicKnowledgeBasePayload,
  type ClinicType,
} from "./clinic-knowledge-base.service.js";
import {
  regenerateLocalAgentPromptFromClinicData,
  updateClinicVoiceSettings,
} from "./clinic-synthflow.service.js";

export const DEFAULT_ONBOARDING_CLINIC_NAME = "Northgate Medical Centre";

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export function defaultOnboardingClinicHours(): ClinicHourDay[] {
  return WEEKDAYS.map((day) => ({
    day,
    closed: day === "Saturday" || day === "Sunday",
    openTime: "09:00",
    closeTime: "17:00",
  }));
}

export type ClinicOnboardingInput = {
  fullName: string;
  specialty: string;
  clinic: string;
  fee: string;
  experienceYears: number;
  clinicType: ClinicType;
  clinicHours: ClinicHourDay[];
  address: {
    line1: string;
    line2: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  latitude: number | null;
  longitude: number | null;
  directions?: string;
};

function trimRequired(value: string, label: string, min = 1, max = 200) {
  const next = value.trim();
  if (next.length < min) throw new AppError(400, `${label} is required.`);
  if (next.length > max) throw new AppError(400, `${label} is too long.`);
  return next;
}

function consultationTypeForClinicType(clinicType: ClinicType) {
  if (clinicType === "virtual") return "Video call";
  if (clinicType === "both") return "Both";
  return "In clinic";
}

function formatLocationLine(address: ClinicOnboardingInput["address"]) {
  return [address.line1, address.line2, address.city, address.state, address.postalCode, address.country]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ")
    .slice(0, 240);
}

/** True when profile + knowledge base cover the clinic setup wizard. */
export function isClinicSetupComplete(input: {
  specialtyId: string | null | undefined;
  specialtyName: string | null | undefined;
  clinic: string | null | undefined;
  fee: string | null | undefined;
  knowledgeBase: {
    clinicType: string;
    addressLine1: string;
    addressCity: string;
  } | null;
}) {
  const specialtyOk =
    Boolean(input.specialtyId) &&
    input.specialtyId !== "unspecified" &&
    Boolean(input.specialtyName?.trim());
  const clinicOk = Boolean(input.clinic?.trim());
  const feeOk = Boolean(input.fee?.trim());
  if (!specialtyOk || !clinicOk || !feeOk || !input.knowledgeBase) return false;

  const type = input.knowledgeBase.clinicType;
  if (type !== "physical" && type !== "virtual" && type !== "both") return false;
  if (type === "virtual") return true;
  return Boolean(input.knowledgeBase.addressLine1.trim() && input.knowledgeBase.addressCity.trim());
}

/**
 * Existing clinics that already filled CRM fields before the wizard existed
 * get a default knowledge-base row so they stay unlocked.
 */
export async function ensureLegacyKnowledgeBaseForCompleteProfile(userId: string) {
  const profile = await prisma.doctorProfile.findUnique({
    where: { userId },
    include: { specialty: true },
  });
  if (!profile) return null;
  if (profile.specialtyId === "unspecified" || !profile.specialty.name.trim()) return null;
  if (!profile.clinic.trim() || !profile.fee.trim()) return null;

  const existing = await prisma.clinicKnowledgeBase.findUnique({
    where: { doctorUserId: userId },
  });
  if (existing) return existing;

  return prisma.clinicKnowledgeBase.create({
    data: {
      doctorUserId: userId,
      clinicType: "physical",
      clinicHours: defaultOnboardingClinicHours() as object,
      addressLine1: profile.location.trim() || profile.clinic.trim(),
      addressCity: "—",
      addressCountry: "United States",
      insuranceProviders: [],
      availableServices: [],
      directions: "",
    },
  });
}

export async function completeClinicOnboarding(userId: string, input: ClinicOnboardingInput) {
  const fullName = trimRequired(input.fullName, "Doctor name", 2, 120);
  const specialty = trimRequired(input.specialty, "Specialty", 1, 120);
  const clinic = trimRequired(input.clinic, "Clinic name", 1, 200);
  const fee = trimRequired(input.fee, "Consultation fee", 1, 40);
  const experienceYears = Number(input.experienceYears);
  if (!Number.isFinite(experienceYears) || experienceYears < 0 || experienceYears > 80) {
    throw new AppError(400, "Enter years of experience between 0 and 80.");
  }
  const clinicType = input.clinicType;

  if (clinicType !== "physical" && clinicType !== "virtual" && clinicType !== "both") {
    throw new AppError(400, "Clinic type must be physical, virtual, or both.");
  }

  const address = {
    line1: (input.address?.line1 || "").trim(),
    line2: (input.address?.line2 || "").trim(),
    city: (input.address?.city || "").trim(),
    state: (input.address?.state || "").trim(),
    postalCode: (input.address?.postalCode || "").trim(),
    country: (input.address?.country || "").trim(),
  };

  const needsAddress = clinicType === "physical" || clinicType === "both";
  if (needsAddress) {
    if (!address.line1) throw new AppError(400, "Street address is required for a physical clinic.");
    if (!address.city) throw new AppError(400, "City is required for a physical clinic.");
  }

  const location = needsAddress ? formatLocationLine(address) : "";
  const hours =
    Array.isArray(input.clinicHours) && input.clinicHours.length
      ? input.clinicHours
      : defaultOnboardingClinicHours();

  const profile: DoctorProfileDto = await updateDoctorProfileForDoctor(userId, {
    fullName,
    specialty,
    clinic,
    fee,
    experienceYears: Math.floor(experienceYears),
    location,
    consultationType: consultationTypeForClinicType(clinicType),
  });

  const knowledgeBase: ClinicKnowledgeBasePayload = await updateClinicKnowledgeBase(userId, {
    clinicType,
    clinicHours: hours,
    insuranceProviders: [],
    address: needsAddress
      ? address
      : { line1: "", line2: "", city: "", state: "", postalCode: "", country: "" },
    latitude: needsAddress ? input.latitude : null,
    longitude: needsAddress ? input.longitude : null,
    directions: (input.directions || "").trim(),
    availableServices: [],
  });

  await updateClinicVoiceSettings({ clinicName: clinic });

  // Prepare My Clinic system prompt locally from this onboarding data.
  // Synthflow is updated only when the doctor later Syncs from the dashboard.
  let promptPrepared = false;
  try {
    await regenerateLocalAgentPromptFromClinicData("clinic-onboarding");
    promptPrepared = true;
  } catch (error) {
    console.warn(
      "[clinic-onboarding] Local AI prompt regenerate failed (setup data was still saved):",
      error instanceof Error ? error.message : error,
    );
  }

  return {
    profile,
    knowledgeBase,
    promptPrepared,
    message: promptPrepared
      ? "Clinic setup complete. AI script is ready in My Clinic — Sync from the dashboard to push it to Synthflow."
      : "Clinic setup complete. Your My Clinic details are ready.",
  };
}
