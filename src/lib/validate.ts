import type { Scope, UseMode } from "@/db/schema";

/** Maior valor que cabe em uma coluna integer do banco (em centavos): R$ 21.474.836,47. */
export const MAX_CENTS = 2_147_483_647;
export const MAX_MONEY_LABEL = "R$ 21.474.836,47";

/** Data real no formato YYYY-MM-DD (recusa 2026-02-31, 2026-13-01 etc.). */
export const MIN_YEAR = 1990;
export const MAX_YEAR = 2100;

export function isValidDate(s: string | null | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  if (y < MIN_YEAR || y > MAX_YEAR) return false; // evita anos digitados errado (0026, 9999)
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Mês real no formato YYYY-MM (01 a 12). */
export function isValidMonth(s: string | null | undefined): s is string {
  return !!s && /^\d{4}-(0[1-9]|1[0-2])$/.test(s) && Number(s.slice(0, 4)) >= MIN_YEAR && Number(s.slice(0, 4)) <= MAX_YEAR;
}

/** Uma conta (PF/PJ) só pode receber lançamentos se o modo de uso do usuário a inclui. */
export function scopeAllowed(mode: UseMode, scope: Scope): boolean {
  return mode === "both" || (mode === "pf" && scope === "PF") || (mode === "pj" && scope === "PJ");
}

/** Pró-labore e distribuição de lucros ligam a empresa à pessoa: não existem para quem usa só a conta pessoal. */
export function companyFeaturesAllowed(mode: UseMode): boolean {
  return mode !== "pf";
}

/** Usuário de acesso: 3 a 32 caracteres, sem espaços (letras, números, . _ - @). */
export const USERNAME_RE = /^[A-Za-z0-9._@-]{3,32}$/;
export const USERNAME_ERROR = "Usuário: 3 a 32 caracteres, sem espaços (letras maiúsculas/minúsculas, números, . _ - @).";

/** No login, espaços digitados no usuário são ignorados (usuários não têm espaço). */
export function normalizeLoginUsername(s: string): string {
  return s.replace(/\s+/g, "");
}

export const MODE_ERROR = "Seu modo de uso não inclui essa conta. Mude o modo em Minha conta, se precisar.";

/** Erro de violação de unicidade do Postgres (código 23505), mesmo quando o driver embrulha o erro. */
export function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } } | null;
  return err?.code === "23505" || err?.cause?.code === "23505";
}

/** "2026-12" -> "12/2026" */
export function monthBR(month: string): string {
  const [y, m] = month.split("-");
  return `${m}/${y}`;
}

export function duplicateProLaboreError(month: string): string {
  return `Já existe pró-labore registrado em ${monthBR(month)}. Para corrigir o valor, edite o existente em Transações.`;
}
