import { describe, expect, it } from "vitest";
import { MAX_CENTS, companyFeaturesAllowed, isValidDate, isValidMonth, scopeAllowed } from "./validate";
import { parseMoneyToCents, parseMoneyAllowZero } from "./categorize";

describe("isValidDate", () => {
  it("aceita datas reais, inclusive 29/02 de ano bissexto", () => {
    expect(isValidDate("2026-12-31")).toBe(true);
    expect(isValidDate("2028-02-29")).toBe(true);
  });
  it("recusa datas inexistentes e formatos errados", () => {
    expect(isValidDate("2026-02-31")).toBe(false);
    expect(isValidDate("2027-02-29")).toBe(false);
    expect(isValidDate("2026-13-01")).toBe(false);
    expect(isValidDate("2026-00-10")).toBe(false);
    expect(isValidDate("26-01-01")).toBe(false);
    expect(isValidDate("")).toBe(false);
    expect(isValidDate(undefined)).toBe(false);
  });
});

describe("isValidMonth", () => {
  it("aceita 01 a 12 e recusa o resto", () => {
    expect(isValidMonth("2026-01")).toBe(true);
    expect(isValidMonth("2026-12")).toBe(true);
    expect(isValidMonth("2026-13")).toBe(false);
    expect(isValidMonth("2026-00")).toBe(false);
    expect(isValidMonth("2026-1")).toBe(false);
  });
});

describe("scopeAllowed / companyFeaturesAllowed", () => {
  it("respeita o modo de uso", () => {
    expect(scopeAllowed("both", "PF")).toBe(true);
    expect(scopeAllowed("both", "PJ")).toBe(true);
    expect(scopeAllowed("pf", "PF")).toBe(true);
    expect(scopeAllowed("pf", "PJ")).toBe(false);
    expect(scopeAllowed("pj", "PJ")).toBe(true);
    expect(scopeAllowed("pj", "PF")).toBe(false);
  });
  it("pró-labore e lucros só fora do modo só pessoal", () => {
    expect(companyFeaturesAllowed("both")).toBe(true);
    expect(companyFeaturesAllowed("pj")).toBe(true);
    expect(companyFeaturesAllowed("pf")).toBe(false);
  });
});

describe("limite de valor", () => {
  it("recusa valores que não cabem no banco", () => {
    expect(parseMoneyToCents("21.474.836,47")).toBe(MAX_CENTS);
    expect(parseMoneyToCents("21.474.836,48")).toBeNull();
    expect(parseMoneyToCents("30000000")).toBeNull();
    expect(parseMoneyAllowZero("30000000")).toBeNull();
    expect(parseMoneyToCents("1.250,90")).toBe(125090);
  });
});

describe("intervalo de anos", () => {
  it("recusa anos digitados errado", () => {
    for (const d of ["0026-12-10", "1900-01-01", "2101-01-01", "9999-12-31"]) expect(isValidDate(d)).toBe(false);
    for (const m of ["0026-12", "9999-01"]) expect(isValidMonth(m)).toBe(false);
  });
  it("aceita os limites", () => {
    expect(isValidDate("1990-01-01")).toBe(true);
    expect(isValidDate("2100-12-31")).toBe(true);
    expect(isValidMonth("2026-12")).toBe(true);
  });
});
