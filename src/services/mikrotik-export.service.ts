import { prisma } from "../config/db";
import { Prisma } from "@prisma/client";

type TicketWithPackage = Prisma.TicketGetPayload<{ include: { package: true } }>;

/**
 * Convertit une duree (valeur + unite) en format RouterOS pour
 * limit-uptime. RouterOS ne connait pas nativement l'unite "mois" -- on
 * l'approxime a 30 jours, et "semaine" est convertie en jours (RouterOS
 * comprend "Xd" mais pas "Xw").
 */
function toRouterOsUptime(value: number, unit: string): string {
  switch (unit) {
    case "HOUR":
      return `${value}h`;
    case "WEEK":
      return `${value * 7}d`;
    case "MONTH":
      return `${value * 30}d`;
    case "DAY":
    default:
      return `${value}d`;
  }
}

/**
 * Construit un script RouterOS (.rsc) qui cree un utilisateur Hotspot pour
 * chaque ticket de la demande. A coller dans le terminal MikroTik (Winbox >
 * New Terminal) ou a importer via la commande /import.
 *
 * Le profil Hotspot n'est pas force ici : par defaut MikroTik applique le
 * profil "default". Cree un profil Hotspot du meme nom que chacun de tes
 * forfaits (limite de vitesse, etc.) si tu veux des limites differentes par
 * forfait -- sinon tous les tickets utiliseront les memes limites reseau.
 *
 * Cet export .rsc reste disponible EN PLUS de l'envoi direct par API
 * (voir mikrotik-api.service.ts) -- utile comme solution de secours si le
 * routeur est injoignable au moment de la validation.
 */
export async function buildMikrotikScript(requestId: number): Promise<string> {
  const tickets = await prisma.ticket.findMany({
    where: { requestId },
    include: { package: true },
    orderBy: { id: "asc" },
  });

  if (tickets.length === 0) {
    throw new Error("Aucun ticket a exporter pour cette demande.");
  }

  const lines = tickets.map((t: TicketWithPackage) => {
    const uptime = toRouterOsUptime(t.package.durationValue, t.package.durationUnit);
    return `/ip hotspot user add name=${t.code} password=${t.code} limit-uptime=${uptime} comment="InnovaNet ticket #${t.id} - ${t.package.name}"`;
  });

  return [
    `# Export InnovaNet - Demande #${requestId}`,
    `# ${tickets.length} ticket(s) genere(s) le ${new Date().toISOString()}`,
    `# A coller dans Winbox > New Terminal, ou importer via /import file=nomdufichier.rsc`,
    "",
    ...lines,
    "",
  ].join("\n");
}
