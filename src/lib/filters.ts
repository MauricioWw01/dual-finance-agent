import type { Kind, Scope } from "@/db/schema";

export type TxFilters = { scope?: Scope; kind?: Kind; category?: string; q?: string; from?: string; to?: string; page: number };
export const PAGE_SIZE = 50;

type SP = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Lê e valida os filtros vindos da URL (valores inválidos são ignorados). */
export function parseFilters(sp: SP): TxFilters {
  const scope = first(sp.scope), kind = first(sp.kind), from = first(sp.from), to = first(sp.to);
  const page = Number(first(sp.page));
  return {
    scope: scope === "PF" || scope === "PJ" ? scope : undefined,
    kind: kind === "in" || kind === "out" ? kind : undefined,
    category: first(sp.category)?.slice(0, 60),
    q: first(sp.q)?.slice(0, 100),
    from: from && DATE.test(from) ? from : undefined,
    to: to && DATE.test(to) ? to : undefined,
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/** Monta a query string com os filtros ativos (sem a página, a menos que informada). */
export function toQuery(f: TxFilters, extra: Record<string, string | number | undefined> = {}): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ scope: f.scope, kind: f.kind, category: f.category, q: f.q, from: f.from, to: f.to, ...extra })) {
    if (v !== undefined && v !== "") p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}