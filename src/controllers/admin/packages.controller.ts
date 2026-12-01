import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../../config/db";
import { logAction } from "../../services/audit.service";
import { setFlash } from "../../utils/flash";
import { sortPackagesByDuration } from "../../utils/duration";

const packageSchema = z.object({
  name: z.string().min(2, "Nom trop court."),
  durationValue: z.coerce.number().int().positive("Duree invalide."),
  durationUnit: z.enum(["HOUR", "DAY", "WEEK", "MONTH"], { errorMap: () => ({ message: "Unite invalide." }) }),
  price: z.coerce.number().int().positive("Prix invalide."),
});

async function getSortedPackages() {
  const packages = await prisma.package.findMany();
  return sortPackagesByDuration(packages);
}

export async function listPackages(req: Request, res: Response) {
  const packages = await getSortedPackages();
  res.render("admin/packages", { packages, error: null, values: null });
}

export async function createPackage(req: Request, res: Response) {
  const parsed = packageSchema.safeParse(req.body);

  if (!parsed.success) {
    const packages = await getSortedPackages();
    return res.status(400).render("admin/packages", {
      packages,
      error: parsed.error.errors[0]?.message ?? "Donnees invalides.",
      values: req.body ?? null,
    });
  }

  const created = await prisma.package.create({ data: parsed.data });
  await logAction(req.session.userId!, "CREATE_PACKAGE", "Package", created.id, JSON.stringify(parsed.data));
  setFlash(req, "success", `Forfait « ${created.name} » ajouté.`);
  res.redirect("/admin/packages");
}

export async function showEditPackage(req: Request, res: Response) {
  const id = Number(req.params.id);
  const pkg = await prisma.package.findUnique({ where: { id } });
  if (!pkg) {
    return res.status(404).send("Forfait introuvable.");
  }
  res.render("admin/package-edit", { pkg, error: null });
}

export async function updatePackage(req: Request, res: Response) {
  const id = Number(req.params.id);
  const parsed = packageSchema.safeParse(req.body);

  if (!parsed.success) {
    const pkg = await prisma.package.findUnique({ where: { id } });
    if (!pkg) {
      return res.status(404).send("Forfait introuvable.");
    }
    return res.status(400).render("admin/package-edit", {
      pkg,
      error: parsed.error.errors[0]?.message ?? "Donnees invalides.",
    });
  }

  const existing = await prisma.package.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).send("Forfait introuvable.");
  }

  await prisma.package.update({ where: { id }, data: parsed.data });
  await logAction(req.session.userId!, "UPDATE_PACKAGE", "Package", id, JSON.stringify(parsed.data));
  setFlash(req, "success", `Forfait « ${parsed.data.name} » mis à jour.`);
  res.redirect("/admin/packages");
}
