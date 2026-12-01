import { Request, Response, NextFunction } from "express";
import { prisma } from "../config/db";

/**
 * Charge l'utilisateur connecte une seule fois par requete et le rend
 * disponible a toutes les vues via res.locals.user (Express fusionne
 * automatiquement res.locals avec les variables passees a res.render).
 * Evite de refaire ce findUnique dans chaque controller juste pour
 * afficher le nom dans la barre du haut.
 */
export async function loadUser(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return next();
  }

  const user = await prisma.user.findUnique({ where: { id: req.session.userId } });

  if (!user) {
    return req.session.destroy(() => res.redirect("/login"));
  }

  res.locals.user = user;

  // Pastille "demandes en attente" dans le menu du gerant : une seule
  // requete COUNT legere, pour que le gerant voie d'un coup d'oeil s'il a
  // quelque chose a traiter, sur n'importe quelle page.
  if (user.role === "MANAGER") {
    res.locals.navPending = await prisma.request.count({
      where: { status: "PENDING", reseller: { managerId: user.id } },
    });
  }

  next();
}
