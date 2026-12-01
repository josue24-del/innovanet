import { prisma } from "../config/db";
import { Prisma } from "@prisma/client";

export class NoStockAvailableError extends Error {
  constructor() {
    super("Aucun ticket disponible pour ce forfait.");
    this.name = "NoStockAvailableError";
  }
}

/**
 * Vend UN ticket du stock disponible (statut GENERATED) d'un revendeur pour
 * un forfait donne : le marque comme VENDU et retourne son code -- c'est le
 * SEUL moment ou le code devient visible. Avant cette action, le revendeur
 * ne voit qu'un compteur de stock, jamais les codes eux-memes, pour eviter
 * qu'un ticket soit communique a un client sans etre officiellement vendu
 * dans le systeme.
 */
export async function sellTicket(resellerId: number, packageId: number) {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const ticket = await tx.ticket.findFirst({
      where: { packageId, status: "GENERATED", request: { resellerId } },
      orderBy: { id: "asc" },
    });

    if (!ticket) {
      throw new NoStockAvailableError();
    }

    return tx.ticket.update({
      where: { id: ticket.id },
      data: { status: "SOLD", soldAt: new Date() },
    });
  });
}
