import { describe, expect, it } from "vitest";
import { checkPairs, findPendencias, marginPct, parseStep, type FechRow } from "./fechamento";

let n = 0;
const row = (o: Partial<FechRow>): FechRow => ({ id: ++n, scope: "PJ", kind: "out", amountCents: 1000, description: "x", date: "2026-12-10", category: "Fornecedores", proLaboreId: null, profitDistributionId: null, ...o });

describe("findPendencias (etapa 1)", () => {
  it("despesa da empresa em categoria pessoal e sem categoria viram pendência", () => {
    const p = findPendencias([row({ category: "Alimentação" }), row({ category: "lazer" }), row({ category: "Outros" }), row({ category: null }), row({ category: "Fornecedores" }), row({ kind: "in", category: "Vendas" })]);
    expect(p.possiblePersonal).toHaveLength(2);
    expect(p.uncategorized).toHaveLength(2);
    expect(p.total).toBe(4);
  });
  it("PF e lançamentos de pró-labore/lucros não entram", () => {
    const p = findPendencias([row({ scope: "PF", category: "Alimentação" }), row({ category: "Outros", proLaboreId: 1 }), row({ category: "Outros", profitDistributionId: 2 })]);
    expect(p.total).toBe(0);
  });
  it("entrada da empresa em Moradia não é gasto pessoal", () => expect(findPendencias([row({ kind: "in", category: "Moradia" })]).possiblePersonal).toHaveLength(0));
});

describe("checkPairs (etapa 3)", () => {
  const pair = (id: number, amount = 5000, f: "proLaboreId" | "profitDistributionId" = "proLaboreId") => [row({ scope: "PJ", kind: "out", amountCents: amount, [f]: id }), row({ scope: "PF", kind: "in", amountCents: amount, [f]: id })];
  it("pares completos e iguais estão ok", () => expect(checkPairs([...pair(1), ...pair(2, 800, "profitDistributionId")])).toMatchObject({ okPairs: 2, total: 0 }));
  it("par sem o lado PF ou sem o lado PJ", () => {
    const [pj, pf] = pair(3);
    expect(checkPairs([pj]).broken[0]).toMatchObject({ type: "prolabore", id: 3, reason: "Falta a entrada correspondente na pessoa física." });
    expect(checkPairs([pf]).broken[0].reason).toBe("Falta a saída na empresa.");
  });
  it("valores diferentes entre os lados", () => {
    const [pj, pf] = pair(4);
    expect(checkPairs([pj, { ...pf, amountCents: 4999 }]).broken[0].reason).toMatch(/valores/);
  });
  it("lançamento manual com categoria de pró-labore/lucros, sem par", () => {
    const c = checkPairs([row({ category: "Pró-labore" }), row({ scope: "PF", kind: "in", category: "Distribuição de lucros" }), row({ scope: "PF", kind: "out", category: "Pró-labore" })]);
    expect(c.manual).toHaveLength(2);
    expect(c.total).toBe(2);
  });
});

describe("marginPct e parseStep", () => {
  it("margem", () => {
    expect(marginPct(2500, 10000)).toBe(25);
    expect(marginPct(-2500, 10000)).toBe(-25);
    expect(marginPct(0, 0)).toBeNull();
    expect(marginPct(9999, 10000)).toBe(99);
  });
  it("etapa inválida cai na 1", () => {
    expect(parseStep("3")).toBe(3);
    for (const v of [undefined, "0", "6", "abc", "2.5", ""]) expect(parseStep(v)).toBe(1);
  });
});
