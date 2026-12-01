import { Router } from "express";
import { prisma } from "../config/db";
import authRoutes from "./auth.routes";
import { requireAuth } from "../middlewares/auth.middleware";
import { requireRole } from "../middlewares/permissions.middleware";
import { showDashboard } from "../controllers/dashboard.controller";

import adminPackagesRoutes from "./admin/packages.routes";
import adminManagersRoutes from "./admin/managers.routes";
import adminAuditRoutes from "./admin/audit.routes";
import adminSettingsRoutes from "./admin/settings.routes";
import managerResellersRoutes from "./manager/resellers.routes";
import managerRequestsRoutes from "./manager/requests.routes";
import resellerRequestsRoutes from "./reseller/requests.routes";
import resellerTicketsRoutes from "./reseller/tickets.routes";

const router = Router();

router.use(authRoutes);

router.get("/dashboard", requireAuth, showDashboard);

// Espace administrateur
router.use("/admin/packages", requireAuth, requireRole("ADMIN"), adminPackagesRoutes);
router.use("/admin/managers", requireAuth, requireRole("ADMIN"), adminManagersRoutes);
router.use("/admin/audit", requireAuth, requireRole("ADMIN"), adminAuditRoutes);
router.use("/admin/settings", requireAuth, requireRole("ADMIN"), adminSettingsRoutes);

// Espace gerant
router.use("/manager/resellers", requireAuth, requireRole("MANAGER"), managerResellersRoutes);
router.use("/manager/requests", requireAuth, requireRole("MANAGER"), managerRequestsRoutes);

// Espace revendeur
router.use("/reseller/request", requireAuth, requireRole("RESELLER"), resellerRequestsRoutes);
router.use("/reseller/tickets", requireAuth, requireRole("RESELLER"), resellerTicketsRoutes);

// Route de test des parties 1-2, conservee
router.get("/", async (req, res) => {
  try {
    const packageCount = await prisma.package.count();
    res.send(
      `InnovaNet est en ligne. Connexion a la base de donnees reussie ` +
      `(${packageCount} forfait(s) trouve(s) en base). Va sur /login pour te connecter.`
    );
  } catch (err) {
    console.error(err);
    res.status(500).send("Le serveur tourne mais la connexion a la base de donnees a echoue.");
  }
});

export default router;
