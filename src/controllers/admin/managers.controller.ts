import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../../config/db";
import { hashPassword, generateRandomPassword } from "../../utils/password";
import { isValidDrcPhone } from "../../utils/phone";
import { logAction } from "../../services/audit.service";
import { setFlash } from "../../utils/flash";

const managerSchema = z.object({
  name: z.string().min(2, "Nom trop court."),
  phone: z.string().refine(isValidDrcPhone, "Numero invalide (format RDC attendu, ex. 0821234567)."),
  password: z.string().min(8, "Mot de passe trop court (8 caracteres minimum)."),
});

// Pour chaque gerant, on calcule le nombre de revendeurs sous sa
// responsabilite, pour donner un premier apercu du perimetre sans
// avoir a ouvrir chaque fiche.
function fetchManagers() {
  return prisma.user.findMany({
    where: { role: "MANAGER" },
    orderBy: { id: "asc" },
    include: { _count: { select: { resellers: true } } },
  });
}

export async function listManagers(req: Request, res: Response) {
  const managers = await fetchManagers();
  res.render("admin/managers", { managers, error: null, values: null });
}

export async function createManager(req: Request, res: Response) {
  const parsed = managerSchema.safeParse(req.body);

  if (!parsed.success) {
    const managers = await fetchManagers();
    return res.status(400).render("admin/managers", {
      managers,
      error: parsed.error.errors[0]?.message ?? "Donnees invalides.",
      values: { name: req.body?.name ?? "", phone: req.body?.phone ?? "" },
    });
  }

  const existing = await prisma.user.findUnique({ where: { phone: parsed.data.phone } });
  if (existing) {
    const managers = await fetchManagers();
    return res.status(400).render("admin/managers", {
      managers,
      error: "Ce numero est deja utilise.",
      values: { name: parsed.data.name, phone: parsed.data.phone },
    });
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const created = await prisma.user.create({
    data: { name: parsed.data.name, phone: parsed.data.phone, passwordHash, role: "MANAGER" },
  });
  await logAction(req.session.userId!, "CREATE_MANAGER", "User", created.id, `${created.name} (${created.phone})`);
  setFlash(req, "success", `Gérant « ${created.name} » créé. Il peut se connecter avec son numéro.`);
  res.redirect("/admin/managers");
}

/**
 * Vue detaillee, cote admin, du perimetre complet d'un gerant : ses
 * revendeurs, ses statistiques (revenu, tickets, demandes en attente) et
 * ses demandes recentes -- les memes donnees que le gerant voit sur son
 * propre tableau de bord, mais consultables par l'administrateur.
 */
export async function showManagerDetail(req: Request, res: Response) {
  const managerId = Number(req.params.id);

  const manager = await prisma.user.findFirst({ where: { id: managerId, role: "MANAGER" } });
  if (!manager) {
    return res.status(404).send("Gerant introuvable.");
  }

  const [resellers, resellerCount, ticketCount, revenueAgg, pendingCount, recentRequests] = await Promise.all([
    prisma.user.findMany({ where: { role: "RESELLER", managerId }, orderBy: { id: "asc" } }),
    prisma.user.count({ where: { role: "RESELLER", managerId } }),
    prisma.ticket.count({ where: { request: { reseller: { managerId } } } }),
    prisma.request.aggregate({
      where: { status: "VALIDATED", reseller: { managerId } },
      _sum: { amount: true },
    }),
    prisma.request.count({ where: { status: "PENDING", reseller: { managerId } } }),
    prisma.request.findMany({
      where: { reseller: { managerId } },
      include: { reseller: true, package: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  res.render("admin/manager-detail", {
    manager,
    resellers,
    stats: {
      resellerCount,
      ticketCount,
      revenue: revenueAgg._sum.amount || 0,
      pendingCount,
    },
    recentRequests,
  });
}

export async function suspendManager(req: Request, res: Response) {
  const id = Number(req.params.id);
  const manager = await prisma.user.findFirst({ where: { id, role: "MANAGER" } });
  if (!manager) {
    return res.status(404).send("Gerant introuvable.");
  }

  await prisma.user.update({ where: { id }, data: { status: "SUSPENDED" } });
  await logAction(req.session.userId!, "SUSPEND_MANAGER", "User", id, `${manager.name} (${manager.phone})`);
  setFlash(req, "success", `${manager.name} est suspendu : il ne peut plus se connecter.`);
  res.redirect("/admin/managers");
}

export async function activateManager(req: Request, res: Response) {
  const id = Number(req.params.id);
  const manager = await prisma.user.findFirst({ where: { id, role: "MANAGER" } });
  if (!manager) {
    return res.status(404).send("Gerant introuvable.");
  }

  await prisma.user.update({ where: { id }, data: { status: "ACTIVE" } });
  await logAction(req.session.userId!, "ACTIVATE_MANAGER", "User", id, `${manager.name} (${manager.phone})`);
  setFlash(req, "success", `${manager.name} est de nouveau actif.`);
  res.redirect("/admin/managers");
}

/**
 * Genere un nouveau mot de passe aleatoire pour un gerant et l'affiche
 * UNE SEULE FOIS a l'ecran (aucun mot de passe n'est jamais recuperable
 * apres coup, seul son hash est stocke). A l'administrateur de le
 * communiquer au gerant de vive voix ou par SMS classique.
 */
export async function resetManagerPassword(req: Request, res: Response) {
  const id = Number(req.params.id);
  const manager = await prisma.user.findFirst({ where: { id, role: "MANAGER" } });
  if (!manager) {
    return res.status(404).send("Gerant introuvable.");
  }

  const newPassword = generateRandomPassword();
  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({ where: { id }, data: { passwordHash } });
  await logAction(req.session.userId!, "RESET_PASSWORD", "User", id, `${manager.name} (${manager.phone})`);

  res.render("admin/password-reset-result", {
    targetName: manager.name,
    targetPhone: manager.phone,
    newPassword,
    backUrl: "/admin/managers",
  });
}
