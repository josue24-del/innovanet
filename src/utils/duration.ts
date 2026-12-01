export const DURATION_UNIT_ORDER: Record<string, number> = { HOUR: 0, DAY: 1, WEEK: 2, MONTH: 3 };

export const DURATION_UNIT_LABELS: Record<string, string> = {
  HOUR: "Heures",
  DAY: "Jours",
  WEEK: "Semaines",
  MONTH: "Mois",
};

const SINGULAR_PLURAL: Record<string, [string, string]> = {
  HOUR: ["heure", "heures"],
  DAY: ["jour", "jours"],
  WEEK: ["semaine", "semaines"],
  MONTH: ["mois", "mois"],
};

export function formatDurationLabel(value: number, unit: string): string {
  const pair = SINGULAR_PLURAL[unit] ?? ["", ""];
  const word = value > 1 ? pair[1] : pair[0];
  return `${value} ${word}`;
}

/**
 * Trie une liste de forfaits par unite (Heure < Jour < Semaine < Mois) puis
 * par valeur croissante a l'interieur de chaque unite -- plus lisible que
 * l'ordre alphabetique par defaut de l'enum en base de donnees.
 */
export function sortPackagesByDuration<T extends { durationUnit: string; durationValue: number }>(
  packages: T[]
): T[] {
  return [...packages].sort((a, b) => {
    const rankDiff = DURATION_UNIT_ORDER[a.durationUnit] - DURATION_UNIT_ORDER[b.durationUnit];
    if (rankDiff !== 0) return rankDiff;
    return a.durationValue - b.durationValue;
  });
}

/**
 * Regroupe des forfaits par unite de duree, pour affichage en categories
 * (ex: menu deroulant avec sections "Heures", "Jours"...). Les unites sans
 * aucun forfait sont omises.
 */
export function groupPackagesByUnit<T extends { durationUnit: string; durationValue: number }>(
  packages: T[]
): Array<{ unit: string; label: string; packages: T[] }> {
  const sorted = sortPackagesByDuration(packages);
  const units = ["HOUR", "DAY", "WEEK", "MONTH"];

  return units
    .map((unit) => ({
      unit,
      label: DURATION_UNIT_LABELS[unit],
      packages: sorted.filter((p) => p.durationUnit === unit),
    }))
    .filter((group) => group.packages.length > 0);
}
