import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError.js";
import * as adminNotificationsService from "../services/admin-notifications.service.js";

export async function listForAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user?.sub) {
      throw new AppError(401, "Authentication required");
    }
    const notifications = await adminNotificationsService.listNotificationsForAdmin(req.user.sub);
    res.json({ success: true, notifications });
  } catch (error) {
    next(error);
  }
}

export async function markAllReadForAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user?.sub) {
      throw new AppError(401, "Authentication required");
    }
    const result = await adminNotificationsService.markAllNotificationsReadForAdmin(req.user.sub);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function markOneReadForAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user?.sub) {
      throw new AppError(401, "Authentication required");
    }
    const id = typeof req.params.id === "string" ? req.params.id.trim() : "";
    if (!id) throw new AppError(400, "Notification id is required");
    const result = await adminNotificationsService.markNotificationReadForAdmin(req.user.sub, id);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}
