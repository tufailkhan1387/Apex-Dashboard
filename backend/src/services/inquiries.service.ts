import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import { notifyAdminsOfNewInquiry } from "./admin-notifications.service.js";

export type CreateInquiryInput = {
  fullName: string;
  workEmail: string;
  phone: string;
  clinicName: string;
  role: string;
  specialty: string;
  country: string;
  inquiryType: string;
  message: string;
};

export type PublicInquiry = {
  id: string;
  fullName: string;
  workEmail: string;
  phone: string;
  clinicName: string;
  role: string;
  specialty: string;
  country: string;
  inquiryType: string;
  message: string;
  source: string;
  stage: string;
  receivedAt: string;
};

function toPublicInquiry(row: {
  id: string;
  fullName: string;
  workEmail: string;
  phone: string;
  clinicName: string;
  role: string;
  specialty: string;
  country: string;
  inquiryType: string;
  message: string;
  source: string;
  stage: string;
  receivedAt: Date;
}): PublicInquiry {
  return {
    id: row.id,
    fullName: row.fullName,
    workEmail: row.workEmail,
    phone: row.phone,
    clinicName: row.clinicName,
    role: row.role,
    specialty: row.specialty,
    country: row.country,
    inquiryType: row.inquiryType,
    message: row.message,
    source: row.source,
    stage: row.stage,
    receivedAt: row.receivedAt.toISOString(),
  };
}

export const INQUIRY_STAGES = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal",
  "Won",
  "Lost",
] as const;

export const INQUIRY_SOURCES = ["Web Form", "AI Call"] as const;

export type InquiryStageSummary = {
  all: number;
  New: number;
  Contacted: number;
  Qualified: number;
  Proposal: number;
  Won: number;
  Lost: number;
};

/** Persist a new web-form inquiry. Source/stage/receivedAt are set by the database defaults. */
export async function createInquiry(input: CreateInquiryInput): Promise<PublicInquiry> {
  const row = await prisma.inquiry.create({
    data: {
      fullName: input.fullName,
      workEmail: input.workEmail,
      phone: input.phone,
      clinicName: input.clinicName,
      role: input.role,
      specialty: input.specialty,
      country: input.country,
      inquiryType: input.inquiryType,
      message: input.message,
      source: "Web Form",
      stage: "New",
    },
  });

  try {
    await notifyAdminsOfNewInquiry(row);
  } catch (err) {
    console.error("[inquiries] Failed to create admin notifications for inquiry", row.id, err);
  }

  return toPublicInquiry(row);
}

function buildInquirySearchFilter(q: string) {
  return {
    OR: [
      { fullName: { contains: q, mode: "insensitive" as const } },
      { workEmail: { contains: q, mode: "insensitive" as const } },
      { phone: { contains: q, mode: "insensitive" as const } },
      { clinicName: { contains: q, mode: "insensitive" as const } },
      { specialty: { contains: q, mode: "insensitive" as const } },
      { role: { contains: q, mode: "insensitive" as const } },
      { country: { contains: q, mode: "insensitive" as const } },
      { inquiryType: { contains: q, mode: "insensitive" as const } },
      { message: { contains: q, mode: "insensitive" as const } },
    ],
  };
}

/** Super Admin: list inquiries with optional search / stage / source filters. */
export async function listInquiries(params: {
  q?: string;
  stage?: string;
  source?: string;
}): Promise<{ inquiries: PublicInquiry[]; summary: InquiryStageSummary }> {
  const q = params.q?.trim() || "";
  const stage = params.stage?.trim() || "";
  const source = params.source?.trim() || "";

  const baseFilters: Record<string, unknown>[] = [];
  if (source && INQUIRY_SOURCES.includes(source as (typeof INQUIRY_SOURCES)[number])) {
    baseFilters.push({ source });
  }
  if (q) baseFilters.push(buildInquirySearchFilter(q));

  const listFilters = [...baseFilters];
  if (stage && INQUIRY_STAGES.includes(stage as (typeof INQUIRY_STAGES)[number])) {
    listFilters.push({ stage });
  }

  const listWhere = listFilters.length ? { AND: listFilters } : undefined;
  const summaryWhere = baseFilters.length ? { AND: baseFilters } : undefined;

  const [rows, grouped] = await Promise.all([
    prisma.inquiry.findMany({
      where: listWhere,
      orderBy: { receivedAt: "desc" },
    }),
    prisma.inquiry.groupBy({
      by: ["stage"],
      where: summaryWhere,
      _count: { _all: true },
    }),
  ]);

  const summary: InquiryStageSummary = {
    all: 0,
    New: 0,
    Contacted: 0,
    Qualified: 0,
    Proposal: 0,
    Won: 0,
    Lost: 0,
  };

  for (const item of grouped) {
    const count = item._count._all;
    summary.all += count;
    if (item.stage in summary) {
      summary[item.stage as keyof Omit<InquiryStageSummary, "all">] = count;
    }
  }

  return {
    inquiries: rows.map(toPublicInquiry),
    summary,
  };
}

/** Super Admin: load a single inquiry by id. */
export async function getInquiryById(id: string): Promise<PublicInquiry | null> {
  const row = await prisma.inquiry.findUnique({ where: { id } });
  return row ? toPublicInquiry(row) : null;
}

/** Super Admin: update inquiry pipeline stage. */
export async function updateInquiryStage(
  id: string,
  stage: (typeof INQUIRY_STAGES)[number],
): Promise<PublicInquiry> {
  if (!INQUIRY_STAGES.includes(stage)) {
    throw new AppError(400, "Invalid inquiry stage.");
  }

  const existing = await prisma.inquiry.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, "Inquiry not found.");

  if (existing.stage === stage) {
    return toPublicInquiry(existing);
  }

  const row = await prisma.inquiry.update({
    where: { id },
    data: { stage },
  });
  return toPublicInquiry(row);
}
