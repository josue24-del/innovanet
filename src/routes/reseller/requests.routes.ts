import { Router } from "express";
import { showRequestForm, submitRequest } from "../../controllers/reseller/requests.controller";

const router = Router();
router.get("/", showRequestForm);
router.post("/", submitRequest);
export default router;
