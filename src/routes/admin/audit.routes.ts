import { Router } from "express";
import { listAuditLogs } from "../../controllers/admin/audit.controller";

const router = Router();
router.get("/", listAuditLogs);
export default router;
