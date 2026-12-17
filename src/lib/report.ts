import type { Scope } from "@/db/schema";
import { isValidMonth } from "./validate";

export type ReportRow = {
  scope: Scope;
  kind: "in" | "out";
  amountCents: number;
  category: string | null;
  proLaboreId: number | null;
  profitDistributionId: number | null;
};

export type CategoryTotal = { name: string; totalCents: number; pct: number };
export type ScopeReport = {
  inCents: number;
  outCents: number;
  balanceCents: number;
  count: number;
  inByCategory: CategoryTotal[];
  outByCategory: CategoryTotal[];
  /** Só PJ: saídas que são pró-labore e saídas que são retiradas de lucro. */
  proLaboreCents: number;
  distributionCents: number;
  /** Só PJ: resultado da empresa no período (entradas menos saídas, sem contar as retiradas de lucro). */
  resultCents: number;
};

export type Period = { kind: "month" | "year"; from: string; to: string; label: string; key: string };

const MONTH_NAMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Período do relatório a partir de ?mes=YYYY-MM ou ?ano=YYYY (mês atual se nada válido for informado). */
export function resolvePeriod(mes: string | undefined, ano: string | undefined, currentMonth: string): Period {
  if (!isValidMonth(mes) && ano && /^\d{4}$/.test(ano) && Number(ano) >= 2000 && Number(ano) <= 2100) {
    return { kind: "year", from: `${ano}-01-01`, to: `${ano}-12-31`, label: `Ano de ${ano}`, key: ano };
  }
  const month = isValidMonth(mes) ? mes : currentMonth;
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { kind: "month", from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}`, label: `${MONTH_NAMES[m - 1][0].toUpperCase()}${MONTH_NAMES[m - 1].slice(1)} de ${y}`, key: month };
}

function byCategory(map: Map<string, number>, total: number): CategoryTotal[] {
  return [...map.entries()]
    .map(([name, totalCents]) => ({ name, totalCents, pct: total > 0 ? Math.floor((totalCents * 100) / total) : 0 }))
    .sort((a, b) => b.totalCents - a.totalCents || a.name.localeCompare(b.name, "pt-BR"));
}

/** Totais, categorias e (na PJ) pró-labore, retiradas e resultado do conjunto de lançamentos de uma conta. */
export function buildScopeReport(rows: ReportRow[]): ScopeReport {
  const ins = new Map<string, number>(), outs = new Map<string, number>();
  let inCents = 0, outCents = 0, proLaboreCents = 0, distributionCents = 0;
  for (const r of rows) {
    const name = r.category?.trim() || "Sem categoria";
    if (r.kind === "in") {
      inCents += r.amountCents;
      ins.set(name, (ins.get(name) ?? 0) + r.amountCents);
    } else {
      outCents += r.amountCents;
      outs.set(name, (outs.get(name) ?? 0) + r.amountCents);
      if (r.proLaboreId !== null) proLaboreCents += r.amountCents;
      if (r.profitDistributionId !== null) distributionCents += r.amountCents;
    }
  }
  return {
    inCents,
    outCents,
    balanceCents: inCents - outCents,
    count: rows.length,
    inByCategory: byCategory(ins, inCents),
    outByCategory: byCategory(outs, outCents),
    proLaboreCents,
    distributionCents,
    resultCents: inCents - (outCents - distributionCents),
  };
}
