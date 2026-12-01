import { Request, Response } from "express";
import { prisma } from "../../config/db";
import { sellTicket, NoStockAvailableError } from "../../services/sale.service";
import { logAction } from "../../services/audit.service";
import { groupPackagesByUnit } from "../../utils/duration";

export async function showTickets(req: Request, res: Response) {
  const resellerId = req.session.userId!;

  // Stock disponible : uniquement un COMPTE par forfait, jamais les codes
  // eux-memes -- les codes ne sont reveles qu'au moment de la vente.
  const availableCounts = await prisma.ticket.groupBy({
    by: ["packageId"],
    where: { status: "GENERATED", request: { resellerId } },
    _count: { _all: true },
  });

  const packageIds = availableCounts.map((a: { packageId: number }) => a.packageId);
  const packages = packageIds.length > 0 ? await prisma.package.findMany({ where: { id: { in: packageIds } } }) : [];

  const packagesWithStock = packages.map((p: (typeof packages)[number]) => ({
    ...p,
    available:
      availableCounts.find((a: { packageId: number }) => a.packageId === p.id)?._count._all || 0,
  }));

  const stockGroups = groupPackagesByUnit(packagesWithStock);

  // Historique des ventes : la ou le code redevient visible, puisqu'il a
  // deja ete communique a un client -- il n'y a plus rien a proteger.
  const soldTickets = await prisma.ticket.findMany({
    where: { status: { in: ["SOLD", "ACTIVE", "EXPIRED"] }, request: { resellerId } },
    include: { package: true },
    orderBy: { soldAt: "desc" },
    take: 50,
  });

  const requests = await prisma.request.findMany({
    where: { resellerId },
    include: { package: true },
    orderBy: { createdAt: "desc" },
  });

  res.render("reseller/tickets", { stockGroups, soldTickets, requests });
}

export async function sellTicketHandler(req: Request, res: Response) {
  const packageId = Number(req.params.packageId);

  try {
    const ticket = await sellTicket(req.session.userId!, packageId);
    await logAction(req.session.userId!, "SELL_TICKET", "Ticket", ticket.id);

    // Infos d'affichage uniquement : forfait vendu + stock restant, pour
    // proposer "Vendre un autre" sans repasser par la liste.
    const [pkg, remaining] = await Promise.all([
      prisma.package.findUnique({ where: { id: packageId } }),
      prisma.ticket.count({
        where: { packageId, status: "GENERATED", request: { resellerId: req.session.userId! } },
      }),
    ]);

    res.render("reseller/ticket-sold", { code: ticket.code, pkg, packageId, remaining });
  } catch (err) {
    if (err instanceof NoStockAvailableError) {
      return res.status(400).send(err.message);
    }
    console.error(err);
    res.status(500).send("Erreur lors de la vente du ticket.");
  }
}
