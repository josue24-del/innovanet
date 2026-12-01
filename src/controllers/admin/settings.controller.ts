import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../../config/db";
import { logAction } from "../../services/audit.service";

const settingsSchema = z.object({
  mikrotikHost: z.string().min(1, "Adresse du routeur requise."),
  mikrotikPort: z.coerce.number().int().positive("Port invalide."),
  mikrotikUser: z.string().min(1, "Utilisateur requis."),
  mikrotikPassword: z.string().optional(),
});

async function getOrCreateSettings() {
  return prisma.setting.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1 },
  });
}

export async function showSettings(req: Request, res: Response) {
  const settings = await getOrCreateSettings();
  res.render("admin/settings", { settings, error: null, saved: false });
}

export async function updateSettings(req: Request, res: Response) {
  const parsed = settingsSchema.safeParse(req.body);

  if (!parsed.success) {
    const settings = await getOrCreateSettings();
    return res.status(400).render("admin/settings", {
      settings,
      error: parsed.error.errors[0]?.message ?? "Donnees invalides.",
      saved: false,
    });
  }

  // Le mot de passe n'est mis a jour que si un nouveau est saisi -- laisser
  // le champ vide garde le mot de passe deja enregistre, pour ne pas avoir
  // a le retaper a chaque modification d'un autre reglage.
  const data: any = {
    mikrotikHost: parsed.data.mikrotikHost,
    mikrotikPort: parsed.data.mikrotikPort,
    mikrotikUser: parsed.data.mikrotikUser,
  };
  if (parsed.data.mikrotikPassword) {
    data.mikrotikPassword = parsed.data.mikrotikPassword;
  }

  await prisma.setting.upsert({
    where: { id: 1 },
    update: data,
    create: { id: 1, ...data },
  });

  await logAction(req.session.userId!, "UPDATE_SETTINGS", "Setting", 1, "Reglages MikroTik modifies");

  const settings = await getOrCreateSettings();
  res.render("admin/settings", { settings, error: null, saved: true, success: "Réglages enregistrés avec succès." });
}
