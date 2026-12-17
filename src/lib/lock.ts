import { monthBR } from "./validate";

export const monthOfDate = (d: string) => d.slice(0, 7);

/** Meses (YYYY-MM, sem repetir, em ordem) entre as datas que estão fechados. */
export function lockedMonthsOf(dates: string[], closed: Set<string>): string[] {
  return [...new Set(dates.map(monthOfDate))].filter((m) => closed.has(m)).sort();
}

export function closedMonthError(months: string[]): string {
  const list = months.map(monthBR).join(", ");
  return `${months.length === 1 ? `O mês ${list} está fechado` : `Os meses ${list} estão fechados`}. Reabra em Fechamento para alterar lançamentos da empresa.`;
}

/** Só se fecha um mês que já terminou (anterior ao mês atual). */
export function canCloseMonth(mes: string, current: string): boolean {
  return mes < current;
}
