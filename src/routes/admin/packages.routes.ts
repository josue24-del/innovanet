import { Router } from "express";
import { listPackages, createPackage, showEditPackage, updatePackage } from "../../controllers/admin/packages.controller";

const router = Router();
router.get("/", listPackages);
router.post("/", createPackage);
router.get("/:id/edit", showEditPackage);
router.post("/:id", updatePackage);
export default router;
