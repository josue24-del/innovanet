import { Router } from "express";
import {
  listRequests,
  approveRequest,
  declineRequest,
  exportRequestTickets,
  pushRequestToMikrotik,
} from "../../controllers/manager/requests.controller";

const router = Router();
router.get("/", listRequests);
router.post("/:id/validate", approveRequest);
router.post("/:id/reject", declineRequest);
router.get("/:id/export", exportRequestTickets);
router.post("/:id/push-mikrotik", pushRequestToMikrotik);
export default router;
