import { AppError } from "../utils/AppError.js";
import { getValidAccessToken } from "./epic-oauth.service.js";

type FhirBundle = {
  resourceType?: string;
  total?: number;
  entry?: Array<{ resource?: Record<string, unknown> }>;
};

async function fhirFetch(
  doctorUserId: string,
  path: string,
  query?: Record<string, string | undefined>,
) {
  const { accessToken, fhirBaseUrl } = await getValidAccessToken(doctorUserId);
  const url = new URL(path.replace(/^\//, ""), `${fhirBaseUrl}/`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value != null && value !== "") url.searchParams.set(key, value);
    }
  }

  const res = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/fhir+json",
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    throw new AppError(502, `Epic FHIR returned non-JSON (${res.status})`);
  }

  if (!res.ok) {
    const issue =
      json && typeof json === "object" && "issue" in json
        ? (json as { issue?: Array<{ diagnostics?: string }> }).issue?.[0]?.diagnostics
        : undefined;
    throw new AppError(res.status === 401 ? 401 : 502, issue || `Epic FHIR request failed (${res.status})`, json);
  }

  return json;
}

function mapPatient(resource: Record<string, unknown>) {
  const name = Array.isArray(resource.name) ? (resource.name[0] as Record<string, unknown>) : null;
  const telecom = Array.isArray(resource.telecom)
    ? (resource.telecom as Array<Record<string, unknown>>)
    : [];
  const phone = telecom.find((t) => t.system === "phone")?.value;
  const email = telecom.find((t) => t.system === "email")?.value;
  const given = Array.isArray(name?.given) ? (name?.given as string[]).join(" ") : "";
  const family = typeof name?.family === "string" ? name.family : "";

  return {
    id: String(resource.id || ""),
    resourceType: "Patient",
    fullName: [given, family].filter(Boolean).join(" ").trim() || "Unknown",
    birthDate: typeof resource.birthDate === "string" ? resource.birthDate : null,
    gender: typeof resource.gender === "string" ? resource.gender : null,
    phone: typeof phone === "string" ? phone : null,
    email: typeof email === "string" ? email : null,
    active: resource.active !== false,
    raw: resource,
  };
}

function mapAppointment(resource: Record<string, unknown>) {
  const participants = Array.isArray(resource.participant)
    ? (resource.participant as Array<Record<string, unknown>>)
    : [];
  const patientRef = participants
    .map((p) => p.actor as Record<string, unknown> | undefined)
    .find((a) => typeof a?.reference === "string" && String(a.reference).startsWith("Patient/"));

  return {
    id: String(resource.id || ""),
    resourceType: "Appointment",
    status: typeof resource.status === "string" ? resource.status : null,
    start: typeof resource.start === "string" ? resource.start : null,
    end: typeof resource.end === "string" ? resource.end : null,
    description: typeof resource.description === "string" ? resource.description : null,
    patientReference: typeof patientRef?.reference === "string" ? patientRef.reference : null,
    raw: resource,
  };
}

export async function searchEpicPatients(
  doctorUserId: string,
  opts: { name?: string; family?: string; given?: string; birthdate?: string; identifier?: string; _count?: string },
) {
  const bundle = (await fhirFetch(doctorUserId, "Patient", {
    name: opts.name,
    family: opts.family,
    given: opts.given,
    birthdate: opts.birthdate,
    identifier: opts.identifier,
    _count: opts._count || "20",
  })) as FhirBundle;

  const patients = (bundle.entry || [])
    .map((e) => e.resource)
    .filter((r): r is Record<string, unknown> => Boolean(r && r.resourceType === "Patient"))
    .map(mapPatient);

  return { total: bundle.total ?? patients.length, patients };
}

export async function getEpicPatient(doctorUserId: string, patientId: string) {
  const resource = (await fhirFetch(doctorUserId, `Patient/${encodeURIComponent(patientId)}`)) as Record<
    string,
    unknown
  >;
  if (resource.resourceType !== "Patient") {
    throw new AppError(502, "Unexpected Epic response for Patient read");
  }
  return mapPatient(resource);
}

export async function searchEpicAppointments(
  doctorUserId: string,
  opts: {
    patient?: string;
    date?: string;
    status?: string;
    actor?: string;
    _count?: string;
  },
) {
  const bundle = (await fhirFetch(doctorUserId, "Appointment", {
    patient: opts.patient,
    date: opts.date,
    status: opts.status,
    actor: opts.actor,
    _count: opts._count || "20",
  })) as FhirBundle;

  const appointments = (bundle.entry || [])
    .map((e) => e.resource)
    .filter((r): r is Record<string, unknown> => Boolean(r && r.resourceType === "Appointment"))
    .map(mapAppointment);

  return { total: bundle.total ?? appointments.length, appointments };
}

export async function getEpicAppointment(doctorUserId: string, appointmentId: string) {
  const resource = (await fhirFetch(
    doctorUserId,
    `Appointment/${encodeURIComponent(appointmentId)}`,
  )) as Record<string, unknown>;
  if (resource.resourceType !== "Appointment") {
    throw new AppError(502, "Unexpected Epic response for Appointment read");
  }
  return mapAppointment(resource);
}
