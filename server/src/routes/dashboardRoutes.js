import { Router } from "express";
import { getStats } from "../controllers/dashboardController.js";
import { requireUserAuth } from "../middleware/auth.js";

const dashboardRoutes = Router();

dashboardRoutes.use(requireUserAuth);
dashboardRoutes.get("/stats", getStats);

export default dashboardRoutes;
