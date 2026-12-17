import type { Scope } from "@/db/schema";
import { DISTRIBUTION_CATEGORY } from "./distribuicao";
import { pctOf } from "./percent";

export type FechRow = {
  id: number;
  scope: Scope;
  kind: "in" | "out";
  amountCents: number;
  description: string;
  date: string;
  category: string | null;
  proLaboreId: number | null;
  profitDistributionId: number | null;
};

const norm = (s: string | null) => (s ?? "").trim().toLowerCase();

/** Categorias típicas da vida pessoal: numa despesa da empresa merecem uma segunda olhada (Princípio da Entidade). */
export const PERSONAL_CATEGORIES = ["moradia", "alimentação", "transporte", "saúde", "lazer"];

export type Pendencias = { possiblePersonal: FechRow[]; uncategorized: FechRow[]; total: number };

/** Etapa 1: despesas da empresa que parecem pessoais e lançamentos da empresa sem categoria definida ("Outros"). */
export function findPendencias(rows: FechRow[]): Pendencias {
  const pj = rows.filter((r) => r.scope === "PJ" && r.proLaboreId === null && r.profitDistributionId === null);
  const possiblePersonal = pj.filter((r) => r.kind === "out" && PERSONAL_CATEGORIES.includes(norm(r.category)));
  const uncategorized = pj.filter((r) => norm(r.category) === "" || norm(r.category) === "outros");
  return { possiblePersonal, uncategorized, total: possiblePersonal.length + uncategorized.length };
}

export type BrokenPair = { type: "prolabore" | "lucro"; id: number; reason: string; rows: FechRow[] };
export type PairCheck = { okPairs: number; broken: BrokenPair[]; manual: FechRow[]; total: number };

const MANUAL_CATEGORIES = ["pró-labore", norm(DISTRIBUTION_CATEGORY)];

function checkGroup(type: BrokenPair["type"], id: number, g: FechRow[]): BrokenPair | null {
  const pjOut = g.filter((r) => r.scope === "PJ" && r.kind === "out");
  const pfIn = g.filter((r) => r.scope === "PF" && r.kind === "in");
  if (g.length === 2 && pjOut.length === 1 && pfIn.length === 1) {
    return pjOut[0].amountCents === pfIn[0].amountCents ? null : { type, id, reason: "Os valores da saída na empresa e da entrada na pessoa física são diferentes.", rows: g };
  }
  if (pjOut.length === 0) return { type, id, reason: "Falta a saída na empresa.", rows: g };
  if (pfIn.length === 0) return { type, id, reason: "Falta a entrada correspondente na pessoa física.", rows: g };
  return { type, id, reason: "O par tem lançamentos a mais ou fora do padrão.", rows: g };
}

/** Etapa 3: todo pró-labore e toda retirada de lucro precisa ter os dois lados (PJ saída + PF entrada) e os mesmos valores. */
export function checkPairs(rows: FechRow[]): PairCheck {
  const groups = new Map<string, { type: BrokenPair["type"]; id: number; rows: FechRow[] }>();
  for (const r of rows) {
    const key = r.proLaboreId !== null ? `p${r.proLaboreId}` : r.profitDistributionId !== null ? `l${r.profitDistributionId}` : null;
    if (!key) continue;
    const g = groups.get(key) ?? { type: r.proLaboreId !== null ? "prolabore" : "lucro", id: (r.proLaboreId ?? r.profitDistributionId)!, rows: [] };
    g.rows.push(r);
    groups.set(key, g);
  }
  const broken: BrokenPair[] = [];
  let okPairs = 0;
  for (const g of groups.values()) {
    const b = checkGroup(g.type, g.id, g.rows);
    if (b) broken.push(b);
    else okPairs++;
  }
  // lançados "na mão" em Transações, com a categoria de pró-labore/lucros, mas sem o par automático
  const manual = rows.filter((r) => r.proLaboreId === null && r.profitDistributionId === null && MANUAL_CATEGORIES.includes(norm(r.category)) && ((r.scope === "PJ" && r.kind === "out") || (r.scope === "PF" && r.kind === "in")));
  return { okPairs, broken, manual, total: broken.length + manual.length };
}

/** Margem líquida em % inteiro (para baixo); null quando não houve entrada. */
export function marginPct(resultCents: number, inCents: number): number | null {
  if (inCents <= 0) return null;
  return resultCents >= 0 ? pctOf(resultCents, inCents) : -pctOf(-resultCents, inCents);
}

export const FECH_STEPS = ["Despesas da empresa", "Pró-labore", "Pares PJ e PF", "Resultado do mês", "Resumo e relatório"] as const;

export function parseStep(v: string | undefined): number {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= FECH_STEPS.length ? n : 1;
}
