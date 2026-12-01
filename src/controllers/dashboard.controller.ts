import { Request, Response } from "express";
import { prisma } from "../config/db";
import { buildDailySeries, seriesStartDate } from "../utils/series";

const SERIES_DAYS = 14;

export async function showDashboard(req: Request, res: Response) {
  const user = res.locals.user;
  const since = seriesStartDate(SERIES_DAYS);

  if (user.role === "ADMIN") {
    const [
      managerCount,
      resellerCount,
      ticketCount,
      revenueAgg,
      pendingCount,
      recentRequests,
      revenueRows,
      ticketStatus,
      topGroups,
    ] = await Promise.all([
      prisma.user.count({ where: { role: "MANAGER" } }),
      prisma.user.count({ where: { role: "RESELLER" } }),
      prisma.ticket.count(),
      prisma.request.aggregate({ where: { status: "VALIDATED" }, _sum: { amount: true } }),
      prisma.request.count({ where: { status: "PENDING" } }),
      prisma.request.findMany({
        where: { status: "VALIDATED" },
        include: { reseller: true, package: true },
        orderBy: { validatedAt: "desc" },
        take: 8,
      }),
      prisma.request.findMany({
        where: { status: "VALIDATED", validatedAt: { gte: since } },
        select: { validatedAt: true, amount: true },
      }),
      prisma.ticket.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.request.groupBy({
        by: ["resellerId"],
        where: { status: "VALIDATED" },
        _sum: { amount: true },
        orderBy: { _sum: { amount: "desc" } },
        take: 5,
      }),
    ]);

    const topIds = (topGroups as any[]).map((g) => g.resellerId as number);
    const topUsers = topIds.length > 0 ? await prisma.user.findMany({ where: { id: { in: topIds } } }) : [];
    const topResellers = (topGroups as any[]).map((g) => ({
      name: topUsers.find((u: { id: number; name: string }) => u.id === g.resellerId)?.name ?? "—",
      amount: (g._sum?.amount as number | null) || 0,
    }));

    const countOf = (statuses: string[]) =>
      (ticketStatus as any[])
        .filter((t) => statuses.includes(t.status))
        .reduce((sum, t) => sum + (t._count?._all || 0), 0);

    return res.render("admin/dashboard", {
      user,
      stats: {
        managerCount,
        resellerCount,
        ticketCount,
        pendingCount,
        revenue: revenueAgg._sum.amount || 0,
        ticketsInStock: countOf(["GENERATED"]),
        ticketsSold: countOf(["SOLD", "ACTIVE", "EXPIRED"]),
      },
      series: buildDailySeries(
        revenueRows.map((r: { validatedAt: Date | null; amount: number }) => ({ date: r.validatedAt, value: r.amount })),
        SERIES_DAYS
      ),
      topResellers,
      recentRequests,
    });
  }

  if (user.role === "MANAGER") {
    const scope = { reseller: { managerId: user.id } };
    const [resellerCount, ticketCount, revenueAgg, pendingCount, recentRequests, pendingRequests, revenueRows] =
      await Promise.all([
        prisma.user.count({ where: { role: "RESELLER", managerId: user.id } }),
        prisma.ticket.count({ where: { request: { reseller: { managerId: user.id } } } }),
        prisma.request.aggregate({ where: { status: "VALIDATED", ...scope }, _sum: { amount: true } }),
        prisma.request.count({ where: { status: "PENDING", ...scope } }),
        prisma.request.findMany({
          where: scope,
          include: { reseller: true, package: true },
          orderBy: { createdAt: "desc" },
          take: 8,
        }),
        prisma.request.findMany({
          where: { status: "PENDING", ...scope },
          include: { reseller: true, package: true },
          orderBy: { createdAt: "asc" },
          take: 5,
        }),
        prisma.request.findMany({
          where: { status: "VALIDATED", validatedAt: { gte: since }, ...scope },
          select: { validatedAt: true, amount: true },
        }),
      ]);

    return res.render("manager/dashboard", {
      user,
      stats: {
        resellerCount,
        ticketCount,
        revenue: revenueAgg._sum.amount || 0,
        pendingCount,
      },
      series: buildDailySeries(
        revenueRows.map((r: { validatedAt: Date | null; amount: number }) => ({ date: r.validatedAt, value: r.amount })),
        SERIES_DAYS
      ),
      pendingRequests,
      recentRequests,
    });
  }

  if (user.role === "RESELLER") {
    const [ticketCount, pendingCount, stockCount, soldCount, recentRequests, soldRows] = await Promise.all([
      prisma.ticket.count({ where: { request: { resellerId: user.id } } }),
      prisma.request.count({ where: { resellerId: user.id, status: "PENDING" } }),
      prisma.ticket.count({ where: { status: "GENERATED", request: { resellerId: user.id } } }),
      prisma.ticket.count({
        where: { status: { in: ["SOLD", "ACTIVE", "EXPIRED"] }, request: { resellerId: user.id } },
      }),
      prisma.request.findMany({
        where: { resellerId: user.id },
        include: { package: true },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.ticket.findMany({
        where: { soldAt: { gte: since }, request: { resellerId: user.id } },
        select: { soldAt: true },
      }),
    ]);

    return res.render("reseller/dashboard", {
      user,
      stats: {
        rightsBalance: user.rightsBalance,
        ticketCount,
        pendingCount,
        stockCount,
        soldCount,
      },
      series: buildDailySeries(
        soldRows.map((t: { soldAt: Date | null }) => ({ date: t.soldAt, value: 1 })),
        SERIES_DAYS
      ),
      recentRequests,
    });
  }

  return res.status(403).send("Role inconnu.");
}
