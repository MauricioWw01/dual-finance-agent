import type { DistributionKind } from "@/db/schema";
import { pctOf, reached } from "./percent";

export const DISTRIBUTION_CATEGORY = "Distribuição de lucros";
export const DISTRIBUTION_LABEL: Record<DistributionKind, string> = { advance: "Antecipação", regular: "Distribuição apurada" };

/** A partir deste percentual do resultado já retirado, o app avisa (atenção). */
export const ATTENTION_PERCENT = 80;

export type RetiradaStatus = "ok" | "atencao" | "excedido";
export type Retirada = {
  status: RetiradaStatus;
  /** Resultado do ano que ainda pode ser retirado (nunca negativo). */
  margemCents: number;
  /** Quanto a retirada passa do resultado (0 quando não passa). */
  excessoCents: number;
  /** Percentual do resultado já retirado (para baixo; para cima só quando passou do resultado); null quando não há resultado positivo. */
  percentual: number | null;
};

/**
 * Compara o que o sócio retirou no ano com o resultado da empresa no mesmo ano
 * (entradas da PJ menos saídas da PJ, sem contar as próprias retiradas).
 * É uma estimativa de caixa, não o lucro contábil.
 */
export function analiseRetirada(resultadoCents: number, retiradoCents: number): Retirada {
  if (retiradoCents <= 0) return { status: "ok", margemCents: Math.max(resultadoCents, 0), excessoCents: 0, percentual: resultadoCents > 0 ? 0 : null };
  if (resultadoCents <= 0) return { status: "excedido", margemCents: 0, excessoCents: retiradoCents, percentual: null };
  const percentual = pctOf(retiradoCents, resultadoCents);
  if (retiradoCents > resultadoCents) return { status: "excedido", margemCents: 0, excessoCents: retiradoCents - resultadoCents, percentual };
  const status: RetiradaStatus = reached(retiradoCents, resultadoCents, ATTENTION_PERCENT) ? "atencao" : "ok";
  return { status, margemCents: resultadoCents - retiradoCents, excessoCents: 0, percentual };
}
