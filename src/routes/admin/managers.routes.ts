import { Router } from "express";
import {
  listManagers,
  createManager,
  showManagerDetail,
  suspendManager,
  activateManager,
  resetManagerPassword,
} from "../../controllers/admin/managers.controller";

const router = Router();
router.get("/", listManagers);
router.post("/", createManager);
router.get("/:id", showManagerDetail);
router.post("/:id/suspend", suspendManager);
router.post("/:id/activate", activateManager);
router.post("/:id/reset-password", resetManagerPassword);
export default router;
