import { Router, type NextFunction, type Request, type Response } from "express";
import { Role } from "@prisma/client";
import { authenticate, requireRole } from "../middleware/auth.js";
import { attachClinicContext } from "../middleware/clinic-context.js";
import { requireDoctorEnrollment } from "../middleware/enrollment.js";
import { AppError } from "../utils/AppError.js";
import * as epicController from "../controllers/epic.controller.js";

/** Public Epic OAuth redirect target (no auth — state is validated server-side). */
export const epicPublicRouter = Router();
epicPublicRouter.get("/callback", epicController.callback);

/** Authenticated clinic doctor Epic integration APIs. */
export const doctorEpicRouter = Router();

function requireClinicOwner(req: Request, _res: Response, next: NextFunction) {
  if (!req.clinicContext?.isOwner) {
    return next(new AppError(403, "Only the clinic doctor can manage Epic integration."));
  }
  return next();
}

doctorEpicRouter.use(
  authenticate,
  requireRole(Role.DOCTOR, Role.CLINIC_STAFF),
  attachClinicContext,
  requireDoctorEnrollment,
  requireClinicOwner,
);

doctorEpicRouter.get("/status", epicController.status);
doctorEpicRouter.get("/connect", epicController.connect);
doctorEpicRouter.delete("/connection", epicController.disconnect);

doctorEpicRouter.get("/patients", epicController.listPatients);
doctorEpicRouter.get("/patients/:id", epicController.readPatient);
doctorEpicRouter.get("/appointments", epicController.listAppointments);
doctorEpicRouter.get("/appointments/:id", epicController.readAppointment);
