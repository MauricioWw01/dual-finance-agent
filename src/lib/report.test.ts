import { describe, expect, it } from "vitest";
import { buildScopeReport, resolvePeriod, type ReportRow } from "./report";
import { duplicateProLaboreError, isUniqueViolation, monthBR } from "./validate";

const row = (o: Partial<ReportRow>): ReportRow => ({ scope: "PJ", kind: "out", amountCents: 100, category: "Outros", proLaboreId: null, profitDistributionId: null, ...o });

describe("resolvePeriod", () => {
  it("mês informado, com último dia certo", () => {
    expect(resolvePeriod("2026-02", undefined, "2026-12")).toMatchObject({ kind: "month", from: "2026-02-01", to: "2026-02-28", label: "Fevereiro de 2026" });
    expect(resolvePeriod("2028-02", undefined, "2026-12").to).toBe("2028-02-29");
    expect(resolvePeriod("2026-12", undefined, "2026-01").to).toBe("2026-12-31");
  });
  it("ano informado", () => expect(resolvePeriod(undefined, "2026", "2026-12")).toMatchObject({ kind: "year", from: "2026-01-01", to: "2026-12-31", label: "Ano de 2026" }));
  it("mês inválido ou ausente cai no mês atual; ano inválido também", () => {
    expect(resolvePeriod("2026-13", undefined, "2026-12").key).toBe("2026-12");
    expect(resolvePeriod(undefined, "abcd", "2026-12").key).toBe("2026-12");
    expect(resolvePeriod(undefined, "1999", "2026-12").key).toBe("2026-12");
    expect(resolvePeriod(undefined, undefined, "2026-12").kind).toBe("month");
  });
  it("mês válido tem prioridade sobre o ano", () => expect(resolvePeriod("2026-05", "2025", "2026-12").key).toBe("2026-05"));
});

describe("buildScopeReport", () => {
  it("totais, saldo e categorias ordenadas por valor", () => {
    const r = buildScopeReport([row({ kind: "in", amountCents: 10000, category: "Vendas" }), row({ amountCents: 3000, category: "Aluguel" }), row({ amountCents: 1000, category: "Outros" }), row({ amountCents: 1000, category: null })]);
    expect(r).toMatchObject({ inCents: 10000, outCents: 5000, balanceCents: 5000, count: 4 });
    expect(r.outByCategory.map((c) => c.name)).toEqual(["Aluguel", "Outros", "Sem categoria"]);
    expect(r.outByCategory[0]).toMatchObject({ totalCents: 3000, pct: 60 });
  });
  it("pró-labore e retiradas separados; resultado não conta as retiradas", () => {
    const r = buildScopeReport([row({ kind: "in", amountCents: 100000 }), row({ amountCents: 20000, proLaboreId: 1 }), row({ amountCents: 10000 }), row({ amountCents: 30000, profitDistributionId: 7 })]);
    expect(r).toMatchObject({ proLaboreCents: 20000, distributionCents: 30000, outCents: 60000, resultCents: 70000 });
  });
  it("sem lançamentos", () => expect(buildScopeReport([])).toMatchObject({ inCents: 0, outCents: 0, balanceCents: 0, resultCents: 0, inByCategory: [] }));
});

describe("pró-labore duplicado", () => {
  it("mensagem com mês no formato brasileiro", () => {
    expect(monthBR("2026-12")).toBe("12/2026");
    expect(duplicateProLaboreError("2026-12")).toBe("Já existe pró-labore registrado em 12/2026. Para corrigir o valor, edite o existente em Transações.");
  });
  it("reconhece violação de unicidade, também embrulhada", () => {
    expect(isUniqueViolation({ code: "23505" })).toBe(true);
    expect(isUniqueViolation({ cause: { code: "23505" } })).toBe(true);
    expect(isUniqueViolation({ code: "23503" })).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
  });
});
