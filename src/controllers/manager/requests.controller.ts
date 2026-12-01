import { Request, Response } from "express";
import { prisma } from "../../config/db";
import { validateRequest, rejectRequest } from "../../services/request.service";
import { InsufficientRightsError } from "../../services/rights.service";
import { buildMikrotikScript } from "../../services/mikrotik-export.service";
import { pushTicketsToMikrotik } from "../../services/mikrotik-api.service";
import { logAction } from "../../services/audit.service";
import { setFlash } from "../../utils/flash";

export async function listRequests(req: Request, res: Response) {
  const requests = await prisma.request.findMany({
    where: { reseller: { managerId: req.session.userId } },
    include: { reseller: true, package: true },
    orderBy: { createdAt: "desc" },
  });
  res.render("manager/requests", { requests, error: null, success: null });
}

export async function approveRequest(req: Request, res: Response) {
  const requestId = Number(req.params.id);

  const existing = await prisma.request.findUnique({
    where: { id: requestId },
    include: { reseller: true },
  });
  if (!existing || existing.reseller.managerId !== req.session.userId) {
    return res.status(404).send("Demande introuvable.");
  }

  try {
    await validateRequest(requestId, req.session.userId!);
    await logAction(req.session.userId!, "VALIDATE_REQUEST", "Request", requestId);
    setFlash(
      req,
      "success",
      `Demande #${requestId} validée : les tickets sont générés. Envoyez-les maintenant au routeur MikroTik.`
    );
    res.redirect("/manager/requests");
  } catch (err) {
    const requests = await prisma.request.findMany({
      where: { reseller: { managerId: req.session.userId } },
      include: { reseller: true, package: true },
      orderBy: { createdAt: "desc" },
    });
    const message =
      err instanceof InsufficientRightsError ? err.message : "Erreur lors de la validation de la demande.";
    res.status(400).render("manager/requests", { requests, error: message, success: null });
  }
}

export async function declineRequest(req: Request, res: Response) {
  const requestId = Number(req.params.id);

  const existing = await prisma.request.findUnique({
    where: { id: requestId },
    include: { reseller: true },
  });
  if (!existing || existing.reseller.managerId !== req.session.userId) {
    return res.status(404).send("Demande introuvable.");
  }

  await rejectRequest(requestId, req.session.userId!);
  await logAction(req.session.userId!, "REJECT_REQUEST", "Request", requestId);
  setFlash(req, "success", `Demande #${requestId} refusée.`);
  res.redirect("/manager/requests");
}

export async function exportRequestTickets(req: Request, res: Response) {
  const requestId = Number(req.params.id);

  const existing = await prisma.request.findUnique({
    where: { id: requestId },
    include: { reseller: true },
  });
  if (!existing || existing.reseller.managerId !== req.session.userId) {
    return res.status(404).send("Demande introuvable.");
  }
  if (existing.status !== "VALIDATED") {
    return res.status(400).send("Seules les demandes validees peuvent etre exportees vers MikroTik.");
  }

  try {
    const script = await buildMikrotikScript(requestId);
    await logAction(req.session.userId!, "EXPORT_MIKROTIK", "Request", requestId);
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="innovanet_demande_${requestId}.rsc"`);
    res.send(script);
  } catch (err) {
    console.error(err);
    res.status(500).send("Erreur lors de la generation du fichier d'export.");
  }
}

/**
 * Envoie les tickets directement au routeur MikroTik via son API, sans
 * telechargement de fichier. En cas d'echec (routeur injoignable), le
 * gerant est invite a utiliser l'export .rsc manuel comme secours.
 */
export async function pushRequestToMikrotik(req: Request, res: Response) {
  const requestId = Number(req.params.id);

  const existing = await prisma.request.findUnique({
    where: { id: requestId },
    include: { reseller: true },
  });
  if (!existing || existing.reseller.managerId !== req.session.userId) {
    return res.status(404).send("Demande introuvable.");
  }
  if (existing.status !== "VALIDATED") {
    return res.status(400).send("Seules les demandes validees peuvent etre envoyees vers MikroTik.");
  }

  const result = await pushTicketsToMikrotik(requestId);
  await logAction(req.session.userId!, "PUSH_MIKROTIK_API", "Request", requestId, result.message);

  const requests = await prisma.request.findMany({
    where: { reseller: { managerId: req.session.userId } },
    include: { reseller: true, package: true },
    orderBy: { createdAt: "desc" },
  });

  res.status(result.success ? 200 : 400).render("manager/requests", {
    requests,
    error: result.success ? null : result.message,
    success: result.success ? result.message : null,
  });
}
