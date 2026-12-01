import { prisma } from "../config/db";
import { Prisma } from "@prisma/client";
import { deductRights } from "./rights.service";
import { generateTicketsForRequest } from "./ticket.service";

export async function createRequest(resellerId: number, packageId: number, quantity: number) {
  const pkg = await prisma.package.findUnique({ where: { id: packageId } });
  if (!pkg) {
    throw new Error("Forfait introuvable.");
  }

  const amount = pkg.price * quantity;

  return prisma.request.create({
    data: { resellerId, packageId, quantity, amount, status: "PENDING" },
  });
}

/**
 * Valide une demande : verifie et deduit les droits, genere les tickets,
 * et marque la demande comme validee -- le tout dans une seule transaction
 * indivisible. Si une etape echoue, tout est annule, y compris la deduction
 * des droits : impossible de se retrouver avec des droits perdus sans tickets.
 */
export async function validateRequest(requestId: number, managerId: number) {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const request = await tx.request.findUnique({ where: { id: requestId } });
    if (!request) {
      throw new Error("Demande introuvable.");
    }
    if (request.status !== "PENDING") {
      throw new Error("Cette demande a deja ete traitee.");
    }

    await deductRights(tx, request.resellerId, request.quantity);
    await generateTicketsForRequest(tx, request.id, request.packageId, request.quantity);

    return tx.request.update({
      where: { id: requestId },
      data: { status: "VALIDATED", validatedById: managerId, validatedAt: new Date() },
    });
  });
}

export async function rejectRequest(requestId: number, managerId: number) {
  const request = await prisma.request.findUnique({ where: { id: requestId } });
  if (!request) {
    throw new Error("Demande introuvable.");
  }
  if (request.status !== "PENDING") {
    throw new Error("Cette demande a deja ete traitee.");
  }

  return prisma.request.update({
    where: { id: requestId },
    data: { status: "REJECTED", validatedById: managerId, validatedAt: new Date() },
  });
}
