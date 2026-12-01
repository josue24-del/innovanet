import { Prisma } from "@prisma/client";

export class InsufficientRightsError extends Error {
  constructor(available: number, requested: number) {
    super(`Solde de droits insuffisant : ${available} disponible(s), ${requested} demande(s).`);
    this.name = "InsufficientRightsError";
  }
}

/**
 * Verifie et deduit les droits de demande d'un revendeur de facon atomique.
 * Doit TOUJOURS etre appelee a l'interieur d'une transaction Prisma qui
 * englobe aussi la generation des tickets (voir request.service.ts), pour
 * qu'il soit impossible de deduire les droits sans generer les tickets
 * correspondants, ou l'inverse, meme en cas de plantage au milieu.
 */
export async function deductRights(
  tx: Prisma.TransactionClient,
  resellerId: number,
  quantity: number
): Promise<void> {
  const reseller = await tx.user.findUnique({ where: { id: resellerId } });

  if (!reseller) {
    throw new Error("Revendeur introuvable.");
  }

  if (reseller.rightsBalance < quantity) {
    throw new InsufficientRightsError(reseller.rightsBalance, quantity);
  }

  await tx.user.update({
    where: { id: resellerId },
    data: { rightsBalance: { decrement: quantity } },
  });
}
