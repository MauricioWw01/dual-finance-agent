import type { Kind, Scope } from "@/db/schema";

type Rule = { category: string; scope?: Scope; kind: Kind; words: string[] };

const RULES: Rule[] = [
  { category: "Pró-labore", kind: "in", scope: "PF", words: ["pro labore", "pró-labore", "prolabore"] },
  { category: "Pró-labore", kind: "out", scope: "PJ", words: ["pro labore", "pró-labore", "prolabore"] },
  { category: "Vendas", kind: "in", scope: "PJ", words: ["venda", "cliente", "pix recebido", "nota fiscal", "nf-e", "fatura"] },
  { category: "Impostos", kind: "out", scope: "PJ", words: ["das", "simples", "imposto", "iss", "darf", "inss"] },
  { category: "Fornecedores", kind: "out", scope: "PJ", words: ["fornecedor", "estoque", "matéria", "insumo"] },
  { category: "Marketing", kind: "out", scope: "PJ", words: ["anúncio", "anuncio", "ads", "instagram", "marketing"] },
  { category: "Ferramentas e software", kind: "out", scope: "PJ", words: ["software", "assinatura", "saas", "hospedagem", "domínio"] },
  { category: "Salário", kind: "in", scope: "PF", words: ["salário", "salario", "holerite"] },
  { category: "Moradia", kind: "out", scope: "PF", words: ["aluguel", "condomínio", "condominio", "luz", "energia", "água", "internet"] },
  { category: "Alimentação", kind: "out", scope: "PF", words: ["mercado", "supermercado", "ifood", "restaurante", "padaria", "lanche"] },
  { category: "Transporte", kind: "out", scope: "PF", words: ["uber", "99", "combustível", "combustivel", "gasolina", "ônibus", "onibus"] },
  { category: "Saúde", kind: "out", scope: "PF", words: ["farmácia", "farmacia", "médico", "medico", "plano de saúde", "dentista"] },
  { category: "Lazer", kind: "out", scope: "PF", words: ["cinema", "netflix", "spotify", "viagem", "bar"] },
];

import { MAX_CENTS } from "./validate";

function norm(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** Sugere categoria a partir da descrição (heurística por palavras-chave). */
export function suggestCategory(description: string, scope: Scope, kind: Kind): string {
  const text = ` ${norm(description)} `;
  for (const r of RULES) {
    if (r.kind !== kind || (r.scope && r.scope !== scope)) continue;
    if (r.words.some((w) => text.includes(` ${norm(w)} `) || (w.length > 3 && text.includes(norm(w))))) return r.category;
  }
  return "Outros";
}

/** "1.234,56" | "1,234.56" | "1.000" (milhar) | "1234.56" | "12" -> centavos. Só dígitos, ponto e vírgula. */
export function parseMoneyToCents(input: string): number | null {
  const s = input.trim().replace(/[R$\s]/g, "");
  if (!s || !/^[\d.,]+$/.test(s)) return null; // recusa "1e3", "0x10" etc., que o Number() aceitaria
  const lastComma = s.lastIndexOf(","), lastDot = s.lastIndexOf(".");
  let normalized = s;
  if (lastComma >= 0 && lastDot >= 0) normalized = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, ""); // o último separador é o decimal
  else if (lastComma >= 0) normalized = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) normalized = s.replace(/\./g, ""); // 1.000 e 1.234.567: milhar pt-BR
  const n = Number(normalized);
  if (!Number.isFinite(n) || n <= 0) return null;
  const cents = Math.round(n * 100);
  return cents > MAX_CENTS ? null : cents; // acima disso não cabe no banco
}

/** Como parseMoneyToCents, mas aceita zero (ex.: zerar o valor guardado de uma meta). Vazio ou negativo = null. */
export function parseMoneyAllowZero(input: string): number | null {
  const s = input.trim().replace(/[R$\s]/g, "");
  if (!s) return null;
  if (/^0+([.,]0*)?$/.test(s)) return 0;
  return parseMoneyToCents(s);
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export const DEFAULT_CATEGORIES: { name: string; scope: Scope; kind: Kind }[] = [
  ...["Salário", "Pró-labore", "Distribuição de lucros", "Rendimentos", "Outros"].map((name) => ({ name, scope: "PF" as const, kind: "in" as const })),
  ...["Moradia", "Alimentação", "Transporte", "Saúde", "Lazer", "Pró-labore", "Outros"].map((name) => ({ name, scope: "PF" as const, kind: "out" as const })),
  ...["Vendas", "Serviços", "Outros"].map((name) => ({ name, scope: "PJ" as const, kind: "in" as const })),
  ...["Impostos", "Fornecedores", "Marketing", "Ferramentas e software", "Pró-labore", "Distribuição de lucros", "Outros"].map((name) => ({ name, scope: "PJ" as const, kind: "out" as const })),
];
