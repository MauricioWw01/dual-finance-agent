import { describe, expect, it } from "vitest";
import { analiseRetirada } from "./distribuicao";

describe("analiseRetirada", () => {
  it("sem retirada: tudo livre", () => {
    expect(analiseRetirada(100_000, 0)).toEqual({ status: "ok", margemCents: 100_000, excessoCents: 0, percentual: 0 });
  });
  it("sem retirada e sem resultado positivo não é problema", () => {
    expect(analiseRetirada(-5_000, 0)).toEqual({ status: "ok", margemCents: 0, excessoCents: 0, percentual: null });
  });
  it("retirada pequena: ok, com a margem que sobra", () => {
    const r = analiseRetirada(100_000, 50_000);
    expect(r).toMatchObject({ status: "ok", margemCents: 50_000, excessoCents: 0, percentual: 50 });
  });
  it("a partir de 80% do resultado: atenção", () => {
    expect(analiseRetirada(100_000, 79_999).status).toBe("ok");
    expect(analiseRetirada(100_000, 80_000)).toMatchObject({ status: "atencao", margemCents: 20_000, percentual: 80 });
  });
  it("não arredonda para cima: 79,6% é ok e 99,9% ainda não é 100%", () => {
    expect(analiseRetirada(100_000, 79_600)).toMatchObject({ status: "ok", percentual: 79 });
    expect(analiseRetirada(100_000, 99_900)).toMatchObject({ status: "atencao", percentual: 99, excessoCents: 0 });
    expect(analiseRetirada(100_000, 100_040)).toMatchObject({ status: "excedido", percentual: 101 });
  });
  it("retirar exatamente o resultado ainda não excede", () => {
    expect(analiseRetirada(100_000, 100_000)).toMatchObject({ status: "atencao", margemCents: 0, excessoCents: 0, percentual: 100 });
  });
  it("retirar acima do resultado: excedido, com o excesso", () => {
    expect(analiseRetirada(100_000, 130_000)).toMatchObject({ status: "excedido", margemCents: 0, excessoCents: 30_000, percentual: 130 });
  });
  it("resultado zero ou negativo com retirada: excedido pelo valor todo", () => {
    expect(analiseRetirada(0, 10_000)).toMatchObject({ status: "excedido", excessoCents: 10_000, percentual: null });
    expect(analiseRetirada(-20_000, 10_000)).toMatchObject({ status: "excedido", excessoCents: 10_000, percentual: null });
  });
});
