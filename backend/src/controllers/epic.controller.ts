import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import {
  disconnectEpic,
  getEpicConnectionStatus,
  getEpicRedirectUri,
  handleEpicCallback,
  startEpicConnect,
} from "../services/epic-oauth.service.js";
import {
  getEpicAppointment,
  getEpicPatient,
  searchEpicAppointments,
  searchEpicPatients,
} from "../services/epic-fhir.service.js";

function clinicDoctorId(req: Request) {
  const id = req.clinicContext?.ownerDoctorUserId || req.user?.sub;
  if (!id) throw new AppError(401, "Authentication required");
  return id;
}

function clientReturnUrl(returnPath: string, query: Record<string, string>) {
  const base = env.CLIENT_URL.replace(/\/$/, "");
  const path = returnPath.startsWith("/") ? returnPath : `/${returnPath}`;
  const url = new URL(`${base}${path}`);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  return url.toString();
}

export async function status(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await getEpicConnectionStatus(clinicDoctorId(req));
    res.json({ success: true, ...data, redirectUri: getEpicRedirectUri() });
  } catch (err) {
    next(err);
  }
}

export async function connect(req: Request, res: Response, next: NextFunction) {
  try {
    const returnPath =
      typeof req.query.returnPath === "string" ? req.query.returnPath : "/doctor/clinic";
    const started = await startEpicConnect(clinicDoctorId(req), returnPath);
    if (req.query.redirect === "1") {
      return res.redirect(started.authorizeUrl);
    }
    res.json({ success: true, ...started });
  } catch (err) {
    next(err);
  }
}

export async function callback(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await handleEpicCallback({
      code: typeof req.query.code === "string" ? req.query.code : undefined,
      state: typeof req.query.state === "string" ? req.query.state : undefined,
      error: typeof req.query.error === "string" ? req.query.error : undefined,
      error_description:
        typeof req.query.error_description === "string" ? req.query.error_description : undefined,
    });
    return res.redirect(
      clientReturnUrl(result.returnPath, { epic: "connected" }),
    );
  } catch (err) {
    const message = err instanceof AppError ? err.message : "Epic connection failed";
    return res.redirect(clientReturnUrl("/doctor/clinic", { epic: "error", message }));
  }
}

export async function disconnect(req: Request, res: Response, next: NextFunction) {
  try {
    await disconnectEpic(clinicDoctorId(req));
    res.json({ success: true, disconnected: true });
  } catch (err) {
    next(err);
  }
}

export async function listPatients(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await searchEpicPatients(clinicDoctorId(req), {
      name: typeof req.query.name === "string" ? req.query.name : undefined,
      family: typeof req.query.family === "string" ? req.query.family : undefined,
      given: typeof req.query.given === "string" ? req.query.given : undefined,
      birthdate: typeof req.query.birthdate === "string" ? req.query.birthdate : undefined,
      identifier: typeof req.query.identifier === "string" ? req.query.identifier : undefined,
      _count: typeof req.query._count === "string" ? req.query._count : undefined,
    });
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
}

export async function readPatient(req: Request, res: Response, next: NextFunction) {
  try {
    const patient = await getEpicPatient(clinicDoctorId(req), String(req.params.id));
    res.json({ success: true, patient });
  } catch (err) {
    next(err);
  }
}

export async function listAppointments(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await searchEpicAppointments(clinicDoctorId(req), {
      patient: typeof req.query.patient === "string" ? req.query.patient : undefined,
      date: typeof req.query.date === "string" ? req.query.date : undefined,
      status: typeof req.query.status === "string" ? req.query.status : undefined,
      actor: typeof req.query.actor === "string" ? req.query.actor : undefined,
      _count: typeof req.query._count === "string" ? req.query._count : undefined,
    });
    res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
}

export async function readAppointment(req: Request, res: Response, next: NextFunction) {
  try {
    const appointment = await getEpicAppointment(clinicDoctorId(req), String(req.params.id));
    res.json({ success: true, appointment });
  } catch (err) {
    next(err);
  }
}
