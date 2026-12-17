import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import {
  completeClinicOnboarding,
  defaultOnboardingClinicHours,
  DEFAULT_ONBOARDING_CLINIC_NAME,
} from "../services/clinic-onboarding.service.js";
import { getDoctorAccess } from "../services/subscription.service.js";
import { getDoctorProfileForDoctor } from "../services/doctor-profile.service.js";
import { getClinicKnowledgeBase } from "../services/clinic-knowledge-base.service.js";
import { AppError } from "../utils/AppError.js";

const clinicHourSchema = z.object({
  day: z.string().trim().min(3).max(20),
  closed: z.boolean(),
  openTime: z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM 24-hour time"),
  closeTime: z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM 24-hour time"),
});

const addressSchema = z.object({
  line1: z.string().max(200).optional().default(""),
  line2: z.string().max(200).optional().default(""),
  city: z.string().max(100).optional().default(""),
  state: z.string().max(100).optional().default(""),
  postalCode: z.string().max(32).optional().default(""),
  country: z.string().max(100).optional().default(""),
});

const nullableCoord = z
  .union([z.number(), z.null()])
  .optional()
  .transform((value) => (value === undefined ? null : value));

const completeSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  specialty: z.string().trim().min(1).max(120),
  clinic: z.string().trim().min(1).max(200),
  fee: z.string().trim().min(1).max(40),
  experienceYears: z.coerce.number().int().min(0).max(80),
  clinicType: z.enum(["physical", "virtual", "both"]),
  clinicHours: z.array(clinicHourSchema).min(1).max(7).optional(),
  address: addressSchema.optional().default({
    line1: "",
    line2: "",
    city: "",
    state: "",
    postalCode: "",
    country: "",
  }),
  latitude: nullableCoord,
  longitude: nullableCoord,
  directions: z.string().max(2000).optional().default(""),
});

export async function getOnboardingDefaults(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user?.sub) throw new AppError(401, "Authentication required");
    const userId = req.clinicContext?.ownerDoctorUserId || req.user.sub;
    const [profile, knowledgeBase] = await Promise.all([
      getDoctorProfileForDoctor(userId),
      getClinicKnowledgeBase(userId),
    ]);

    res.json({
      success: true,
      defaults: {
        clinicName: DEFAULT_ONBOARDING_CLINIC_NAME,
        clinicHours: defaultOnboardingClinicHours(),
      },
      profile,
      knowledgeBase,
    });
  } catch (error) {
    next(error);
  }
}

export async function completeOnboarding(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user?.sub) throw new AppError(401, "Authentication required");
    const userId = req.clinicContext?.ownerDoctorUserId || req.user.sub;
    const body = completeSchema.parse(req.body ?? {});

    const result = await completeClinicOnboarding(userId, {
      fullName: body.fullName,
      specialty: body.specialty,
      clinic: body.clinic,
      fee: body.fee,
      experienceYears: body.experienceYears,
      clinicType: body.clinicType,
      clinicHours: body.clinicHours?.length ? body.clinicHours : defaultOnboardingClinicHours(),
      address: {
        line1: body.address.line1,
        line2: body.address.line2,
        city: body.address.city,
        state: body.address.state,
        postalCode: body.address.postalCode,
        country: body.address.country,
      },
      latitude: body.latitude,
      longitude: body.longitude,
      directions: body.directions,
    });

    const access = await getDoctorAccess(userId);

    res.json({
      success: true,
      ...result,
      access,
    });
  } catch (error) {
    next(error);
  }
}
