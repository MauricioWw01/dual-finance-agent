import { describe, expect, it } from "vitest";
import { parseFilters, toQuery } from "./filters";

describe("parseFilters", () => {
  it("aceita valores válidos e ignora inválidos", () => {
    const f = parseFilters({ scope: "PJ", kind: "x", from: "2026-01-01", to: "lixo", q: " uber ", page: "3" });
    expect(f).toMatchObject({ scope: "PJ", kind: undefined, from: "2026-01-01", to: undefined, q: "uber", page: 3 });
  });
  it("página padrão 1 e arrays pegam o primeiro valor", () => {
    expect(parseFilters({ page: "-2" }).page).toBe(1);
    expect(parseFilters({ scope: ["PF", "PJ"] }).scope).toBe("PF");
  });
});

describe("toQuery", () => {
  it("serializa só o que foi definido", () => {
    expect(toQuery(parseFilters({ q: "pão & café", scope: "PF" }))).toBe("?scope=PF&q=p%C3%A3o+%26+caf%C3%A9");
    expect(toQuery(parseFilters({}))).toBe("");
    expect(toQuery(parseFilters({ scope: "PF" }), { page: 2 })).toBe("?scope=PF&page=2");
  });
});