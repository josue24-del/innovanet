import { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../../config/db";
import { createRequest } from "../../services/request.service";
import { groupPackagesByUnit } from "../../utils/duration";
import { setFlash } from "../../utils/flash";

const requestSchema = z.object({
  packageId: z.coerce.number().int().positive("Choisis un forfait."),
  quantity: z.coerce.number().int().positive("Quantite invalide."),
});

export async function showRequestForm(req: Request, res: Response) {
  const packages = await prisma.package.findMany();
  const packageGroups = groupPackagesByUnit(packages);
  res.render("reseller/request-form", { packageGroups, error: null });
}

export async function submitRequest(req: Request, res: Response) {
  const parsed = requestSchema.safeParse(req.body);

  if (!parsed.success) {
    const packages = await prisma.package.findMany();
    const packageGroups = groupPackagesByUnit(packages);
    return res.status(400).render("reseller/request-form", {
      packageGroups,
      error: parsed.error.errors[0]?.message ?? "Donnees invalides.",
    });
  }

  try {
    await createRequest(req.session.userId!, parsed.data.packageId, parsed.data.quantity);
    setFlash(
      req,
      "success",
      "Demande envoyée à votre gérant. Réglez le montant en espèces : il validera la demande à réception."
    );
    res.redirect("/reseller/tickets");
  } catch (err) {
    const packages = await prisma.package.findMany();
    const packageGroups = groupPackagesByUnit(packages);
    res.status(400).render("reseller/request-form", { packageGroups, error: "Erreur lors de l'envoi de la demande." });
  }
}
