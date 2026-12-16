import { describe, expect, it } from "vitest";
import { budgetProgress } from "./budget";

describe("budgetProgress", () => {
  it("ok abaixo de 80%", () => expect(budgetProgress(7900, 10000)).toEqual({ pct: 79, state: "ok", remainingCents: 2100 }));
  it("atenção a partir de 80% até o limite (inclusive)", () => {
    expect(budgetProgress(8000, 10000).state).toBe("warn");
    expect(budgetProgress(10000, 10000)).toEqual({ pct: 100, state: "warn", remainingCents: 0 });
  });
  it("estourou acima do limite", () => expect(budgetProgress(12500, 10000)).toEqual({ pct: 125, state: "over", remainingCents: -2500 }));
  it("79,5% ainda é ok e mostra 79% (não arredonda para 80%)", () => {
    expect(budgetProgress(7950, 10000)).toEqual({ pct: 79, state: "ok", remainingCents: 2050 });
    expect(budgetProgress(7999, 10000)).toMatchObject({ pct: 79, state: "ok" });
    expect(budgetProgress(8000, 10000)).toMatchObject({ pct: 80, state: "warn" });
  });
  it("99,6% mostra 99% e só 100% quando chega no limite", () => {
    expect(budgetProgress(9960, 10000)).toMatchObject({ pct: 99, state: "warn" });
    expect(budgetProgress(10000, 10000)).toMatchObject({ pct: 100, state: "warn" });
  });
  it("passou do limite, mesmo por centavos: estourou e mostra mais de 100%", () => {
    expect(budgetProgress(10001, 10000)).toMatchObject({ pct: 101, state: "over", remainingCents: -1 });
    expect(budgetProgress(10040, 10000)).toMatchObject({ pct: 101, state: "over" });
  });
  it("limites que não dividem certinho", () => {
    expect(budgetProgress(2666, 3333)).toMatchObject({ pct: 79, state: "ok" }); // 79,99%
    expect(budgetProgress(2667, 3333)).toMatchObject({ pct: 80, state: "warn" }); // 80,02%
  });
  it("sem gasto", () => expect(budgetProgress(0, 5000).state).toBe("ok"));
});