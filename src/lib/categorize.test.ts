import { describe, expect, it } from "vitest";
import { formatBRL, parseMoneyAllowZero, parseMoneyToCents, suggestCategory } from "./categorize";

describe("parseMoneyAllowZero", () => {
  it("aceita zero em várias formas", () => {
    expect(parseMoneyAllowZero("0")).toBe(0);
    expect(parseMoneyAllowZero("0,00")).toBe(0);
    expect(parseMoneyAllowZero("R$ 0.00")).toBe(0);
  });
  it("valores positivos como o parser normal", () => expect(parseMoneyAllowZero("1.250,90")).toBe(125090));
  it("vazio, negativo e lixo são inválidos", () => {
    expect(parseMoneyAllowZero("")).toBeNull();
    expect(parseMoneyAllowZero("-5")).toBeNull();
    expect(parseMoneyAllowZero("abc")).toBeNull();
  });
});

describe("suggestCategory", () => {
  it("categoriza despesas PF", () => {
    expect(suggestCategory("Supermercado Extra", "PF", "out")).toBe("Alimentação");
    expect(suggestCategory("Uber para reunião", "PF", "out")).toBe("Transporte");
  });
  it("categoriza PJ", () => {
    expect(suggestCategory("Pagamento DAS Simples", "PJ", "out")).toBe("Impostos");
    expect(suggestCategory("Venda para cliente X", "PJ", "in")).toBe("Vendas");
  });
  it("usa Outros quando não reconhece", () => {
    expect(suggestCategory("xyz", "PF", "out")).toBe("Outros");
  });
});

describe("parseMoneyToCents", () => {
  it("interpreta formatos BR e US", () => {
    expect(parseMoneyToCents("1.234,56")).toBe(123456);
    expect(parseMoneyToCents("R$ 10,5")).toBe(1050);
    expect(parseMoneyToCents("12.5")).toBe(1250);
  });
  it("rejeita inválidos", () => {
    expect(parseMoneyToCents("abc")).toBeNull();
    expect(parseMoneyToCents("-5")).toBeNull();
    expect(parseMoneyToCents("")).toBeNull();
  });
  it("formata em BRL", () => {
    expect(formatBRL(123456)).toContain("1.234,56");
  });
});