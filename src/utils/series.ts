export interface DailyPoint {
  key: string;
  label: string;
  value: number;
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/**
 * Regroupe des evenements datés par jour sur les `days` derniers jours
 * (aujourd'hui inclus). Les jours sans evenement valent 0, pour que le
 * graphique ait toujours une echelle de temps continue.
 */
export function buildDailySeries(items: Array<{ date: Date | null; value: number }>, days = 14): DailyPoint[] {
  const totals = new Map<string, number>();
  for (const it of items) {
    if (!it.date) continue;
    const k = dayKey(it.date);
    totals.set(k, (totals.get(k) || 0) + it.value);
  }

  const out: DailyPoint[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const k = dayKey(d);
    out.push({
      key: k,
      label: `${d.getDate()}/${d.getMonth() + 1}`,
      value: totals.get(k) || 0,
    });
  }
  return out;
}

export function seriesStartDate(days = 14): Date {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1));
}
