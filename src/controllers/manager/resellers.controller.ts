import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../../config/db";
import { hashPassword, generateRandomPassword } from "../../utils/password";
import { isValidDrcPhone } from "../../utils/phone";
import { logAction } from "../../services/audit.service";
import { setFlash } from "../../utils/flash";

const resellerSchema = z.object({
  name: z.string().min(2, "Nom trop court."),
  phone: z.string().refine(isValidDrcPhone, "Numero invalide (format RDC attendu, ex. 0821234567)."),
  password: z.string().min(8, "Mot de passe trop court (8 caracteres minimum)."),
});

const rightsSchema = z.object({
  amount: z.coerce.number().int().positive("Quantite invalide."),
});

function fetchResellers(managerId: number | undefined) {
  return prisma.user.findMany({
    where: { role: "RESELLER", managerId },
    orderBy: { id: "asc" },
  });
}

export async function listResellers(req: Request, res: Response) {
  const resellers = await fetchResellers(req.session.userId);
  res.render("manager/resellers", { resellers, error: null, values: null });
}

export async function createReseller(req: Request, res: Response) {
  const parsed = resellerSchema.safeParse(req.body);

  if (!parsed.success) {
    const resellers = await fetchResellers(req.session.userId);
    return res.status(400).render("manager/resellers", {
      resellers,
      error: parsed.error.errors[0]?.message ?? "Donnees invalides.",
      values: { name: req.body?.name ?? "", phone: req.body?.phone ?? "" },
    });
  }

  const existing = await prisma.user.findUnique({ where: { phone: parsed.data.phone } });
  if (existing) {
    const resellers = await fetchResellers(req.session.userId);
    return res.status(400).render("manager/resellers", {
      resellers,
      error: "Ce numero est deja utilise.",
      values: { name: parsed.data.name, phone: parsed.data.phone },
    });
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const created = await prisma.user.create({
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone,
      passwordHash,
      role: "RESELLER",
      managerId: req.session.userId!,
    },
  });
  await logAction(req.session.userId!, "CREATE_RESELLER", "User", created.id, `${created.name} (${created.phone})`);
  setFlash(req, "success", `Revendeur « ${created.name} » créé. Ajoutez-lui des droits pour qu'il puisse commander.`);
  res.redirect("/manager/resellers");
}

export async function addRights(req: Request, res: Response) {
  const resellerId = Number(req.params.id);
  const parsed = rightsSchema.safeParse(req.body);

  if (!parsed.success) {
    setFlash(req, "error", "Quantité de droits invalide.");
    return res.redirect("/manager/resellers");
  }

  // On verifie que ce revendeur appartient bien au gerant connecte, pour
  // qu'un gerant ne puisse jamais attribuer des droits au revendeur d'un autre.
  const reseller = await prisma.user.findFirst({
    where: { id: resellerId, role: "RESELLER", managerId: req.session.userId },
  });
  if (!reseller) {
    return res.status(404).send("Revendeur introuvable.");
  }

  await prisma.user.update({
    where: { id: resellerId },
    data: { rightsBalance: { increment: parsed.data.amount } },
  });
  await logAction(req.session.userId!, "ADD_RIGHTS", "User", resellerId, `+${parsed.data.amount} droits`);
  setFlash(req, "success", `+${parsed.data.amount} droit(s) ajouté(s) à ${reseller.name}.`);

  res.redirect("/manager/resellers");
}

export async function suspendReseller(req: Request, res: Response) {
  const id = Number(req.params.id);
  const reseller = await prisma.user.findFirst({ where: { id, role: "RESELLER", managerId: req.session.userId } });
  if (!reseller) {
    return res.status(404).send("Revendeur introuvable.");
  }

  await prisma.user.update({ where: { id }, data: { status: "SUSPENDED" } });
  await logAction(req.session.userId!, "SUSPEND_RESELLER", "User", id, `${reseller.name} (${reseller.phone})`);
  setFlash(req, "success", `${reseller.name} est suspendu.`);
  res.redirect("/manager/resellers");
}

export async function activateReseller(req: Request, res: Response) {
  const id = Number(req.params.id);
  const reseller = await prisma.user.findFirst({ where: { id, role: "RESELLER", managerId: req.session.userId } });
  if (!reseller) {
    return res.status(404).send("Revendeur introuvable.");
  }

  await prisma.user.update({ where: { id }, data: { status: "ACTIVE" } });
  await logAction(req.session.userId!, "ACTIVATE_RESELLER", "User", id, `${reseller.name} (${reseller.phone})`);
  setFlash(req, "success", `${reseller.name} est de nouveau actif.`);
  res.redirect("/manager/resellers");
}

export async function resetResellerPassword(req: Request, res: Response) {
  const id = Number(req.params.id);
  const reseller = await prisma.user.findFirst({ where: { id, role: "RESELLER", managerId: req.session.userId } });
  if (!reseller) {
    return res.status(404).send("Revendeur introuvable.");
  }

  const newPassword = generateRandomPassword();
  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({ where: { id }, data: { passwordHash } });
  await logAction(req.session.userId!, "RESET_PASSWORD", "User", id, `${reseller.name} (${reseller.phone})`);

  res.render("manager/password-reset-result", {
    targetName: reseller.name,
    targetPhone: reseller.phone,
    newPassword,
    backUrl: "/manager/resellers",
  });
}
