import { describe, expect, it } from "vitest";
import { aliquotaEfetiva, anexoPorFatorR, estimarImpostos, fatorR, inssProLabore, irrfProLabore, vigenciaAviso } from "./tax-simples";

const R = (v: number) => Math.round(v * 100);

describe("DAS", () => {
  it("1ª faixa: alíquota nominal", () => {
    expect(aliquotaEfetiva(R(120_000), "III")).toBeCloseTo(0.06, 10);
    expect(aliquotaEfetiva(R(120_000), "V")).toBeCloseTo(0.155, 10);
  });
  it("2ª faixa do Anexo III: (300.000 x 11,2% - 9.360) / 300.000 = 8,08%", () => {
    expect(aliquotaEfetiva(R(300_000), "III")).toBeCloseTo(0.0808, 10);
  });
  it("2ª faixa do Anexo V: (300.000 x 18% - 4.500) / 300.000 = 16,5%", () => {
    expect(aliquotaEfetiva(R(300_000), "V")).toBeCloseTo(0.165, 10);
  });
  it("sem histórico usa a nominal da 1ª faixa; acima de 4,8 milhões não calcula", () => {
    expect(aliquotaEfetiva(0, "III")).toBe(0.06);
    expect(aliquotaEfetiva(R(4_800_001), "III")).toBeNull();
  });
  it("Fator R: 28% ou mais vai ao Anexo III", () => {
    expect(fatorR(R(28_000), R(100_000))).toBeCloseTo(0.28, 10);
    expect(anexoPorFatorR(0.28)).toBe("III");
    expect(anexoPorFatorR(0.2799)).toBe("V");
    expect(anexoPorFatorR(null)).toBe("V");
  });
});

describe("INSS do pró-labore", () => {
  it("11% do pró-labore", () => expect(inssProLabore(R(3_000))).toBe(R(330)));
  it("limitado ao teto", () => expect(inssProLabore(R(20_000))).toBe(R(932.31)));
  it("abaixo do mínimo, incide sobre o salário mínimo", () => expect(inssProLabore(R(1_000))).toBe(R(178.31)));
  it("sem pró-labore, zero", () => expect(inssProLabore(0)).toBe(0));
});

describe("IRRF do pró-labore (2026)", () => {
  it("até R$ 5.000 o imposto é zerado pelo redutor", () => {
    expect(irrfProLabore(R(5_000), inssProLabore(R(5_000))).irrfCents).toBe(0);
    expect(irrfProLabore(R(3_000), inssProLabore(R(3_000))).irrfCents).toBe(0);
  });
  it("R$ 6.000: imposto 559,77 menos redutor 179,75", () => {
    const r = irrfProLabore(R(6_000), inssProLabore(R(6_000)));
    expect(r.imposto).toBe(R(559.77));
    expect(r.redutor).toBe(R(179.75));
    expect(r.irrfCents).toBe(R(380.02));
  });
  it("acima de R$ 7.350 não há redutor", () => {
    const r = irrfProLabore(R(8_000), inssProLabore(R(8_000)));
    expect(r.redutor).toBe(0);
    expect(r.irrfCents).toBe(r.imposto);
  });
  it("escolhe o desconto mais vantajoso", () => {
    expect(irrfProLabore(R(2_000), inssProLabore(R(2_000))).usouSimplificado).toBe(true);
    expect(irrfProLabore(R(7_000), inssProLabore(R(7_000))).usouSimplificado).toBe(false);
  });
});

describe("estimativa completa", () => {
  const base = { receitaMesCents: R(10_000), receitaAnterioresCents: R(120_000), mesesAnteriores: 12, proLaboreMesCents: R(3_000), folha12Cents: R(36_000), anexo: "auto" as const };
  it("RBT12 120 mil, Fator R 30%: Anexo III a 6%", () => {
    const e = estimarImpostos(base);
    expect(e.ok && e.anexo).toBe("III");
    expect(e.ok && e.dasCents).toBe(R(600));
    expect(e.ok && e.inssCents).toBe(R(330));
    expect(e.ok && e.irrf.irrfCents).toBe(0);
    expect(e.ok && e.totalCents).toBe(R(930));
  });
  it("Fator R baixo cai no Anexo V a 15,5%", () => {
    const e = estimarImpostos({ ...base, folha12Cents: R(10_000) });
    expect(e.ok && e.anexo).toBe("V");
    expect(e.ok && e.dasCents).toBe(R(1_550));
  });
  it("anexo escolhido manualmente vale", () => {
    const e = estimarImpostos({ ...base, folha12Cents: R(10_000), anexo: "III" });
    expect(e.ok && e.anexo).toBe("III");
    expect(e.ok && e.anexoAutomatico).toBe(false);
  });
  it("menos de 12 meses: média x 12; primeiro mês: receita x 12", () => {
    const a = estimarImpostos({ ...base, receitaAnterioresCents: R(30_000), mesesAnteriores: 3 });
    expect(a.ok && a.rbt12Cents).toBe(R(120_000));
    expect(a.ok && a.rbt12Proporcional).toBe(true);
    const b = estimarImpostos({ ...base, receitaAnterioresCents: 0, mesesAnteriores: 0 });
    expect(b.ok && b.rbt12Cents).toBe(R(120_000));
  });
  it("Fator R também é proporcional com pouco histórico", () => {
    const e = estimarImpostos({ ...base, receitaAnterioresCents: R(30_000), mesesAnteriores: 3, folha12Cents: R(9_000) });
    expect(e.ok && e.fatorR).toBeCloseTo(0.3, 10);
    expect(e.ok && e.anexo).toBe("III");
    const p = estimarImpostos({ ...base, receitaAnterioresCents: 0, mesesAnteriores: 0, folha12Cents: 0 });
    expect(p.ok && p.fatorR).toBeCloseTo(0.3, 10);
  });
  it("acima do limite do Simples não calcula", () => {
    const e = estimarImpostos({ ...base, receitaAnterioresCents: R(5_000_000) });
    expect(e.ok).toBe(false);
  });
});

describe("vigência", () => {
  it("2026 sem aviso; 2027 avisa da reforma", () => {
    expect(vigenciaAviso("2026-12")).toBeNull();
    expect(vigenciaAviso("2027-01")).toMatch(/reforma/);
    expect(vigenciaAviso("2025-12")).toMatch(/2026/);
  });
});
