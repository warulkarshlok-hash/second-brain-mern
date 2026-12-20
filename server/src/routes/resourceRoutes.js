import { Router } from "express";
import { create, getById, list, remove, update } from "../controllers/resourceController.js";
import { requireUserAuth } from "../middleware/auth.js";

const resourceRoutes = Router();

resourceRoutes.use(requireUserAuth);
resourceRoutes.post("/", create);
resourceRoutes.get("/", list);
resourceRoutes.get("/:id", getById);
resourceRoutes.patch("/:id", update);
resourceRoutes.delete("/:id", remove);

export default resourceRoutes;
