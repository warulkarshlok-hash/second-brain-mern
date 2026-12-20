import { Router } from "express";
import { create, getById, list } from "../controllers/resourceController.js";
import { requireUserAuth } from "../middleware/auth.js";

const resourceRoutes = Router();

resourceRoutes.use(requireUserAuth);
resourceRoutes.post("/", create);
resourceRoutes.get("/", list);
resourceRoutes.get("/:id", getById);

export default resourceRoutes;
