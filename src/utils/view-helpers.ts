import { formatDurationLabel } from "./duration";

/**
 * Fonctions d'affichage partagees par toutes les vues EJS (exposees via
 * app.locals.h). Les centraliser evite de dupliquer dans chaque page la
 * meme logique de format (montants, dates, badges de statut...).
 */

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Administrateur",
  MANAGER: "Gérant",
  RESELLER: "Revendeur",
};

const REQUEST_STATUS: Record<string, { label: string; tone: string }> = {
  PENDING: { label: "En attente", tone: "warning" },
  VALIDATED: { label: "Validée", tone: "success" },
  REJECTED: { label: "Refusée", tone: "danger" },
};

function pad(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

export const viewHelpers = {
  money(n: number | null | undefined): string {
    return `${Math.round(n || 0).toLocaleString("fr-FR")} FC`;
  },

  num(n: number | null | undefined): string {
    return (n || 0).toLocaleString("fr-FR");
  },

  date(d?: Date | null): string {
    if (!d) return "—";
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  },

  dateTime(d?: Date | null): string {
    if (!d) return "—";
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  },

  /** "il y a 5 min", "il y a 3 h", "hier", sinon la date. */
  relative(d?: Date | null): string {
    if (!d) return "—";
    const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
    if (diffMin < 1) return "à l'instant";
    if (diffMin < 60) return `il y a ${diffMin} min`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `il y a ${diffH} h`;
    const diffD = Math.floor(diffH / 24);
    if (diffD === 1) return "hier";
    if (diffD < 7) return `il y a ${diffD} j`;
    return viewHelpers.date(d);
  },

  initials(name: string): string {
    const parts = (name || "?").trim().split(/\s+/).filter(Boolean);
    const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] || "?").slice(0, 2);
    return letters.toUpperCase();
  },

  roleLabel(role: string): string {
    return ROLE_LABELS[role] ?? role;
  },

  duration(value: number, unit: string): string {
    return formatDurationLabel(value, unit);
  },

  /** Badge de statut d'une demande (HTML statique, aucune donnee utilisateur). */
  requestBadge(status: string): string {
    const s = REQUEST_STATUS[status] ?? { label: status, tone: "neutral" };
    return `<span class="badge badge-${s.tone}"><span class="badge-dot"></span>${s.label}</span>`;
  },

  userBadge(status: string): string {
    return status === "ACTIVE"
      ? `<span class="badge badge-success"><span class="badge-dot"></span>Actif</span>`
      : `<span class="badge badge-neutral"><span class="badge-dot"></span>Suspendu</span>`;
  },

  /** Libelle lisible d'une action du journal d'audit. */
  auditAction(code: string): { label: string; tone: string } {
    const map: Record<string, { label: string; tone: string }> = {
      CREATE_MANAGER: { label: "Création de gérant", tone: "brand" },
      SUSPEND_MANAGER: { label: "Suspension de gérant", tone: "danger" },
      ACTIVATE_MANAGER: { label: "Réactivation de gérant", tone: "success" },
      CREATE_RESELLER: { label: "Création de revendeur", tone: "brand" },
      SUSPEND_RESELLER: { label: "Suspension de revendeur", tone: "danger" },
      ACTIVATE_RESELLER: { label: "Réactivation de revendeur", tone: "success" },
      RESET_PASSWORD: { label: "Mot de passe réinitialisé", tone: "warning" },
      ADD_RIGHTS: { label: "Droits ajoutés", tone: "brand" },
      CREATE_PACKAGE: { label: "Forfait créé", tone: "brand" },
      UPDATE_PACKAGE: { label: "Forfait modifié", tone: "neutral" },
      UPDATE_SETTINGS: { label: "Réglages modifiés", tone: "warning" },
      VALIDATE_REQUEST: { label: "Demande validée", tone: "success" },
      REJECT_REQUEST: { label: "Demande refusée", tone: "danger" },
      EXPORT_MIKROTIK: { label: "Export MikroTik", tone: "neutral" },
      PUSH_MIKROTIK_API: { label: "Envoi API MikroTik", tone: "neutral" },
      SELL_TICKET: { label: "Ticket vendu", tone: "success" },
    };
    return map[code] ?? { label: code, tone: "neutral" };
  },
};

export type ViewHelpers = typeof viewHelpers;
