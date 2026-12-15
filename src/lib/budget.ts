export type BudgetState = "ok" | "warn" | "over";

/** Progresso do orçamento: percentual usado, situação e quanto resta (negativo = estourou). */
export function budgetProgress(spentCents: number, limitCents: number) {
  const pct = limitCents > 0 ? Math.round((spentCents / limitCents) * 100) : 0;
  const state: BudgetState = spentCents > limitCents ? "over" : pct >= 80 ? "warn" : "ok";
  return { pct, state, remainingCents: limitCents - spentCents };
}