import type { Scope } from "@/db/schema";

export type MonthlyRow = { month: string; scope: Scope; kind: "in" | "out"; total: number };
export type MonthPoint = { month: string; label: string; in: number; out: number };

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Mês atual (YYYY-MM) no fuso de Brasília, para o app não "virar o mês" às 21h. */
export function currentMonth(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).format(now);
}

/** Os n meses terminando em `end` (YYYY-MM), em ordem crescente. */
export function lastMonths(end: string, n: number): string[] {
  const [y, m] = end.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${MONTHS[m - 1]}/${String(y).slice(2)}`;
}

/** Entradas e saídas por mês (meses sem lançamento viram zero). `scope` omitido soma PF + PJ. */
export function buildMonthly(rows: MonthlyRow[], months: string[], scope?: Scope): MonthPoint[] {
  return months.map((month) => {
    const mine = rows.filter((r) => r.month === month && (!scope || r.scope === scope));
    const sum = (k: "in" | "out") => mine.filter((r) => r.kind === k).reduce((a, r) => a + r.total, 0);
    return { month, label: monthLabel(month), in: sum("in"), out: sum("out") };
  });
}

/** "R$ 450", "R$ 1,2 mil", "R$ 3,4 mi" (valores em centavos). */
export function compactBRL(cents: number): string {
  const v = Math.abs(cents) / 100;
  const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  const sign = cents < 0 ? "-" : "";
  if (v >= 1_000_000) return `${sign}R$ ${fmt(v / 1_000_000)} mi`;
  if (v >= 1000) return `${sign}R$ ${fmt(v / 1000)} mil`;
  return `${sign}R$ ${fmt(v)}`;
}

/** Arredonda para cima até 1, 2, 2,5, 5 ou 10 × potência de 10 (teto "bonito" do eixo). */
export function niceMax(v: number): number {
  if (v <= 0) return 100;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const s of [1, 2, 2.5, 5, 10]) if (v <= s * p) return s * p;
  return 10 * p;
}

/** Mantém as n maiores categorias e agrupa o resto em "Outras". */
export function topCategories(rows: { name: string; total: number }[], n = 6): { name: string; total: number }[] {
  const sorted = [...rows].filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
  if (sorted.length <= n) return sorted;
  const head = sorted.slice(0, n - 1);
  return [...head, { name: "Outras", total: sorted.slice(n - 1).reduce((a, r) => a + r.total, 0) }];
}