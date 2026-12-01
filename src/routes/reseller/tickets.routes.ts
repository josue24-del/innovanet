import { Router } from "express";
import { showTickets, sellTicketHandler } from "../../controllers/reseller/tickets.controller";

const router = Router();
router.get("/", showTickets);
router.post("/sell/:packageId", sellTicketHandler);
export default router;
