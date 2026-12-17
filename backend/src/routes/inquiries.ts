import { Router } from "express";
import * as inquiriesController from "../controllers/inquiries.controller.js";

/** Public inquiry routes used by the landing Contact form (no auth). */
export const inquiriesRouter = Router();
inquiriesRouter.post("/", inquiriesController.createInquiry);
