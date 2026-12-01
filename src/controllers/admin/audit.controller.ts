import { Request, Response } from "express";
import { prisma } from "../../config/db";

export async function listAuditLogs(req: Request, res: Response) {
  const logs = await prisma.auditLog.findMany({
    include: { actor: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.render("admin/audit", { logs });
}
