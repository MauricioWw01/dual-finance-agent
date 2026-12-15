export const THEME_COOKIE = "dfa_theme";
export type Theme = "auto" | "light" | "dark";

export const THEME_LABEL: Record<Theme, string> = { auto: "Automático (igual ao sistema)", light: "Claro", dark: "Escuro" };

/** Valor guardado no cookie -> tema. Qualquer coisa fora de "light"/"dark" vale como automático. */
export function parseTheme(v: string | undefined | null): Theme {
  return v === "light" || v === "dark" ? v : "auto";
}
