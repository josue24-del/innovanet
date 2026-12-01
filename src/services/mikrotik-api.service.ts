import { RouterOSAPI } from "node-routeros";
import { prisma } from "../config/db";
import { Prisma } from "@prisma/client";

type TicketWithPackage = Prisma.TicketGetPayload<{ include: { package: true } }>;

export interface MikrotikPushResult {
  success: boolean;
  message: string;
}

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
 * Envoie directement les tickets d'une demande validee au routeur MikroTik
 * via son API, sans passer par un fichier .rsc a importer manuellement.
 *
 * Les identifiants de connexion sont lus depuis la table "settings"
 * (modifiable dans /admin/settings), pas depuis le fichier .env -- pour
 * pouvoir changer d'adresse ou de mot de passe sans redemarrer le serveur.
 *
 * IMPORTANT : que l'adresse soit configuree ici ou dans un fichier .env ne
 * change rien au fait que le serveur doit pouvoir atteindre cette adresse
 * sur le reseau. Si InnovaNet est heberge ailleurs que sur le reseau du
 * routeur (ou relie a lui par VPN), cette fonction echouera quelle que
 * soit la configuration -- l'export .rsc manuel reste alors la solution.
 */
export async function pushTicketsToMikrotik(requestId: number): Promise<MikrotikPushResult> {
  const settings = await prisma.setting.findUnique({ where: { id: 1 } });

  if (!settings?.mikrotikHost || !settings.mikrotikUser || !settings.mikrotikPassword) {
    return {
      success: false,
      message: "Identifiants API MikroTik non configures. Renseigne-les dans Reglages (espace admin).",
    };
  }

  const tickets = await prisma.ticket.findMany({
    where: { requestId },
    include: { package: true },
    orderBy: { id: "asc" },
  });

  if (tickets.length === 0) {
    return { success: false, message: "Aucun ticket a envoyer pour cette demande." };
  }

  const connection = new RouterOSAPI({
    host: settings.mikrotikHost,
    user: settings.mikrotikUser,
    password: settings.mikrotikPassword,
    port: settings.mikrotikPort || 8728,
    timeout: 8,
  });

  try {
    await connection.connect();

    for (const ticket of tickets as TicketWithPackage[]) {
      const uptime = toRouterOsUptime(ticket.package.durationValue, ticket.package.durationUnit);
      await connection.write("/ip/hotspot/user/add", [
        `=name=${ticket.code}`,
        `=password=${ticket.code}`,
        `=limit-uptime=${uptime}`,
        `=comment=InnovaNet ticket #${ticket.id} - ${ticket.package.name}`,
      ]);
    }

    await connection.close();

    return {
      success: true,
      message: `${tickets.length} ticket(s) envoye(s) directement au routeur MikroTik.`,
    };
  } catch (err: any) {
    console.error("Erreur d'envoi vers l'API MikroTik :", err);
    try {
      await connection.close();
    } catch {
      // La connexion n'etait peut-etre meme pas etablie -- rien a faire de plus.
    }
    return {
      success: false,
      message:
        "Impossible de joindre le routeur MikroTik (verifie qu'il est allume et que le serveur peut l'atteindre sur le reseau -- voir Reglages). L'export .rsc reste disponible en secours.",
    };
  }
}
