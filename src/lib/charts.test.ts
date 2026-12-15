import { describe, expect, it } from "vitest";
import { buildMonthly, compactBRL, currentMonth, lastMonths, monthLabel, niceMax, topCategories } from "./charts";

describe("meses", () => {
  it("lastMonths atravessa o ano", () => {
    expect(lastMonths("2026-02", 4)).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });
  it("monthLabel", () => expect(monthLabel("2026-12")).toBe("dez/26"));
  it("currentMonth usa o fuso de Brasília", () => {
    expect(currentMonth(new Date("2026-12-01T01:00:00Z"))).toBe("2026-11"); // 22h de 30/11 em Brasília
    expect(currentMonth(new Date("2026-12-15T12:00:00Z"))).toBe("2026-12");
  });
});

describe("buildMonthly", () => {
  const rows = [
    { month: "2026-12", scope: "PF" as const, kind: "in" as const, total: 1000 },
    { month: "2026-12", scope: "PJ" as const, kind: "in" as const, total: 500 },
    { month: "2026-12", scope: "PJ" as const, kind: "out" as const, total: 200 },
  ];
  it("preenche meses vazios e filtra por conta", () => {
    expect(buildMonthly(rows, ["2026-11", "2026-12"], "PJ")).toEqual([
      { month: "2026-11", label: "nov/26", in: 0, out: 0 },
      { month: "2026-12", label: "dez/26", in: 500, out: 200 },
    ]);
  });
  it("sem conta soma PF + PJ", () => expect(buildMonthly(rows, ["2026-12"])[0].in).toBe(1500));
});

describe("formatação e escala", () => {
  it("compactBRL", () => {
    expect(compactBRL(45000)).toBe("R$ 450");
    expect(compactBRL(123456)).toBe("R$ 1,2 mil");
    expect(compactBRL(250000000)).toBe("R$ 2,5 mi");
    expect(compactBRL(-5000)).toBe("-R$ 50");
  });
  it("niceMax", () => {
    expect(niceMax(0)).toBe(100);
    expect(niceMax(123)).toBe(200);
    expect(niceMax(230000)).toBe(250000);
    expect(niceMax(1000)).toBe(1000);
  });
});

describe("topCategories", () => {
  it("agrupa o excedente em Outras e ordena", () => {
    const r = topCategories(Array.from({ length: 8 }, (_, i) => ({ name: `c${i}`, total: (i + 1) * 100 })), 4);
    expect(r.map((x) => x.name)).toEqual(["c7", "c6", "c5", "Outras"]);
    expect(r[3].total).toBe(100 + 200 + 300 + 400 + 500);
  });
  it("ignora zeros e mantém poucas categorias", () => {
    expect(topCategories([{ name: "a", total: 0 }, { name: "b", total: 5 }])).toEqual([{ name: "b", total: 5 }]);
  });
});