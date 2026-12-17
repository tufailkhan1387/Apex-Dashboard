import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { AppError } from "../utils/AppError.js";
import * as inquiriesService from "../services/inquiries.service.js";

const ROLE_OPTIONS = [
  "Doctor",
  "Clinic Owner",
  "Practice Manager",
  "Office Manager",
  "Reception / Front Desk",
  "Other",
] as const;

const SPECIALTY_OPTIONS = [
  "General Practice",
  "Internal Medicine",
  "Family Medicine",
  "Pediatrics",
  "Cardiology",
  "Dermatology",
  "Orthopedics",
  "Obstetrics & Gynecology",
  "Psychiatry",
  "Dentistry",
  "Other / Multi-specialty",
] as const;

const COUNTRY_OPTIONS = [
  "United States",
  "Canada",
  "United Kingdom",
  "Australia",
  "United Arab Emirates",
  "Saudi Arabia",
  "Pakistan",
  "India",
  "Other",
] as const;

const INQUIRY_OPTIONS = [
  "Product Information",
  "Request a Demo",
  "Pricing & Plans",
  "Schedule a Meeting",
  "Other",
] as const;

const createInquirySchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(120),
  workEmail: z
    .string()
    .trim()
    .email("Enter a valid work email.")
    .max(254)
    .transform((value) => value.toLowerCase()),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number.")
    .max(40)
    .refine((value) => value.replace(/\D/g, "").length >= 7, "Enter a valid phone number."),
  clinicName: z.string().trim().min(2, "Clinic / practice name is required.").max(160),
  role: z.enum(ROLE_OPTIONS, { required_error: "Select your role." }),
  specialty: z.enum(SPECIALTY_OPTIONS, { required_error: "Select a medical specialty." }),
  country: z.enum(COUNTRY_OPTIONS, { required_error: "Select your country." }),
  inquiryType: z.enum(INQUIRY_OPTIONS, { required_error: "Select an inquiry type." }),
  message: z
    .string()
    .trim()
    .min(10, "Please share a short message (at least 10 characters).")
    .max(5000),
});

/** Public POST — landing Contact form. No authentication. */
export async function createInquiry(req: Request, res: Response, next: NextFunction) {
  try {
    const body = createInquirySchema.parse(req.body);
    const inquiry = await inquiriesService.createInquiry(body);
    res.status(201).json({
      success: true,
      inquiry: {
        id: inquiry.id,
        stage: inquiry.stage,
        source: inquiry.source,
        receivedAt: inquiry.receivedAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

const listQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  stage: z
    .enum(["All", "New", "Contacted", "Qualified", "Proposal", "Won", "Lost"])
    .optional()
    .default("All"),
  source: z.enum(["all", "Web Form", "AI Call"]).optional().default("all"),
});

/** Super Admin GET — inquiry list with filters. */
export async function listInquiries(req: Request, res: Response, next: NextFunction) {
  try {
    const query = listQuerySchema.parse(req.query);
    const result = await inquiriesService.listInquiries({
      q: query.q,
      stage: query.stage === "All" ? undefined : query.stage,
      source: query.source === "all" ? undefined : query.source,
    });
    res.json({ success: true, inquiries: result.inquiries, summary: result.summary });
  } catch (error) {
    next(error);
  }
}

/** Super Admin GET — single inquiry detail. */
export async function getInquiry(req: Request, res: Response, next: NextFunction) {
  try {
    const inquiryId = String(req.params.inquiryId || "").trim();
    if (!inquiryId) throw new AppError(400, "Inquiry id is required.");
    const inquiry = await inquiriesService.getInquiryById(inquiryId);
    if (!inquiry) throw new AppError(404, "Inquiry not found.");
    res.json({ success: true, inquiry });
  } catch (error) {
    next(error);
  }
}

const updateStageSchema = z.object({
  stage: z.enum(["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"], {
    required_error: "Stage is required.",
    invalid_type_error: "Invalid inquiry stage.",
  }),
});

/** Super Admin PATCH — update inquiry stage. */
export async function updateInquiryStage(req: Request, res: Response, next: NextFunction) {
  try {
    const inquiryId = String(req.params.inquiryId || "").trim();
    if (!inquiryId) throw new AppError(400, "Inquiry id is required.");
    const body = updateStageSchema.parse(req.body);
    const inquiry = await inquiriesService.updateInquiryStage(inquiryId, body.stage);
    res.json({ success: true, inquiry });
  } catch (error) {
    next(error);
  }
}
