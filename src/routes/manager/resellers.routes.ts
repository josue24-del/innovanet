import { Router } from "express";
import {
  listResellers,
  createReseller,
  addRights,
  suspendReseller,
  activateReseller,
  resetResellerPassword,
} from "../../controllers/manager/resellers.controller";

const router = Router();
router.get("/", listResellers);
router.post("/", createReseller);
router.post("/:id/rights", addRights);
router.post("/:id/suspend", suspendReseller);
router.post("/:id/activate", activateReseller);
router.post("/:id/reset-password", resetResellerPassword);
export default router;
