import { pctOf, reached } from "./percent";

export type BudgetState = "ok" | "warn" | "over";

/** A partir deste percentual do limite o orçamento entra em atenção. */
export const WARN_PERCENT = 80;

/**
 * Progresso do orçamento: percentual usado, situação e quanto resta (negativo = estourou).
 * A situação vem da comparação exata dos valores (não do percentual arredondado): 79,5% ainda é "ok".
 */
export function budgetProgress(spentCents: number, limitCents: number) {
  const pct = pctOf(spentCents, limitCents);
  const state: BudgetState = spentCents > limitCents ? "over" : reached(spentCents, limitCents, WARN_PERCENT) ? "warn" : "ok";
  return { pct, state, remainingCents: limitCents - spentCents };
}
