import { describe, expect, it } from "vitest";
import { budgetProgress } from "./budget";

describe("budgetProgress", () => {
  it("ok abaixo de 80%", () => expect(budgetProgress(7900, 10000)).toEqual({ pct: 79, state: "ok", remainingCents: 2100 }));
  it("atenção a partir de 80% até o limite (inclusive)", () => {
    expect(budgetProgress(8000, 10000).state).toBe("warn");
    expect(budgetProgress(10000, 10000)).toEqual({ pct: 100, state: "warn", remainingCents: 0 });
  });
  it("estourou acima do limite", () => expect(budgetProgress(12500, 10000)).toEqual({ pct: 125, state: "over", remainingCents: -2500 }));
  it("sem gasto", () => expect(budgetProgress(0, 5000).state).toBe("ok"));
});