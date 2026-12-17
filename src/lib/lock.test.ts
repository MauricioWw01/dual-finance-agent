import { describe, expect, it } from "vitest";
import { canCloseMonth, closedMonthError, lockedMonthsOf, monthOfDate } from "./lock";

describe("lock", () => {
  it("mês de uma data", () => expect(monthOfDate("2026-11-30")).toBe("2026-11"));
  it("meses fechados entre as datas, sem repetir e em ordem", () => {
    const closed = new Set(["2026-10", "2026-11"]);
    expect(lockedMonthsOf(["2026-11-30", "2026-11-01", "2026-12-05", "2026-10-15"], closed)).toEqual(["2026-10", "2026-11"]);
    expect(lockedMonthsOf(["2026-12-05"], closed)).toEqual([]);
    expect(lockedMonthsOf([], closed)).toEqual([]);
  });
  it("mensagem no singular e no plural", () => {
    expect(closedMonthError(["2026-11"])).toBe("O mês 11/2026 está fechado. Reabra em Fechamento para alterar lançamentos da empresa.");
    expect(closedMonthError(["2026-10", "2026-11"])).toMatch(/^Os meses 10\/2026, 11\/2026 estão fechados\./);
  });
  it("só fecha mês que já terminou", () => {
    expect(canCloseMonth("2026-11", "2026-12")).toBe(true);
    expect(canCloseMonth("2026-12", "2026-12")).toBe(false);
    expect(canCloseMonth("2027-01", "2026-12")).toBe(false);
    expect(canCloseMonth("2025-12", "2026-01")).toBe(true);
  });
});
