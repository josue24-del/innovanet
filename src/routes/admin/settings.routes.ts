import { Router } from "express";
import { showSettings, updateSettings } from "../../controllers/admin/settings.controller";

const router = Router();
router.get("/", showSettings);
router.post("/", updateSettings);
export default router;
