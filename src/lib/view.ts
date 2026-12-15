import type { Scope, UseMode } from "@/db/schema";

export { useModeValues } from "@/db/schema";
export type { UseMode };
export const VIEW_COOKIE = "dfa_view";

export const USE_MODE_LABEL: Record<UseMode, string> = { both: "Pessoal + Empresa", pf: "Só pessoal (PF)", pj: "Só empresa (PJ)" };

/** Conta que o usuário está vendo: PF, PJ ou null (as duas). Quem usa uma conta só nunca vê a outra. */
export function resolveView(mode: UseMode, cookie?: string): Scope | null {
  if (mode === "pf") return "PF";
  if (mode === "pj") return "PJ";
  return cookie === "PF" || cookie === "PJ" ? cookie : null;
}

/** Pró-labore é da empresa: aparece em Tudo e Empresa; some só quando se está vendo a conta pessoal. */
export function showProLabore(view: Scope | null): boolean {
  return view !== "PF";
}
