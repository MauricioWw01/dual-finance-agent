import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { buildWorkbook, neutralizeFormula } from "./export";

describe("buildWorkbook", () => {
  it("gera linhas com valores numéricos, saídas negativas e resumo", async () => {
    const buf = await buildWorkbook([
      { date: "2026-12-05", scope: "PJ", kind: "in", category: "Vendas", description: "Venda A", amountCents: 150050 },
      { date: "2026-12-06", scope: "PJ", kind: "out", category: "Impostos", description: "=HYPERLINK(1)", amountCents: 20000 },
    ]);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const ws = wb.getWorksheet("Transações")!;
    expect(ws.rowCount).toBe(3);
    expect(ws.getCell("F2").value).toBe(1500.5);
    expect(ws.getCell("F3").value).toBe(-200);
    expect(ws.getCell("C3").value).toBe("Saída");
    expect(ws.getCell("E3").value).toBe("'=HYPERLINK(1)");
    expect(ws.getCell("A2").value).toEqual(new Date(Date.UTC(2026, 11, 5)));
    expect(wb.getWorksheet("Resumo")).toBeTruthy();
  });
  it("neutraliza fórmulas", () => {
    expect(neutralizeFormula("+55")).toBe("'+55");
    expect(neutralizeFormula("normal")).toBe("normal");
  });
});