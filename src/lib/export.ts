import ExcelJS from "exceljs";

export type ExportRow = {
  date: string; // YYYY-MM-DD
  scope: "PF" | "PJ";
  kind: "in" | "out";
  category: string | null;
  description: string;
  amountCents: number;
};

const BRL = '"R$" #,##0.00;[Red]-"R$" #,##0.00';

/** Gera a planilha: aba "Transações" (uma linha por lançamento) e aba "Resumo" (fórmulas por conta). */
export async function buildWorkbook(rows: ExportRow[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Dual Finance Agent";
  const ws = wb.addWorksheet("Transações", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = [
    { header: "Data", key: "date", width: 12, style: { numFmt: "dd/mm/yyyy" } },
    { header: "Conta", key: "scope", width: 8 },
    { header: "Tipo", key: "kind", width: 10 },
    { header: "Categoria", key: "category", width: 24 },
    { header: "Descrição", key: "description", width: 44 },
    { header: "Valor (R$)", key: "amount", width: 16, style: { numFmt: BRL } },
  ];
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE4E7EC" } };
  for (const r of rows) {
    const [y, m, d] = r.date.split("-").map(Number);
    ws.addRow({
      date: new Date(Date.UTC(y, m - 1, d)),
      scope: r.scope,
      kind: r.kind === "in" ? "Entrada" : "Saída",
      category: r.category ?? "",
      description: neutralizeFormula(r.description),
      // saídas negativas: facilita somar e ver o saldo
      amount: (r.kind === "out" ? -r.amountCents : r.amountCents) / 100,
    });
  }
  ws.autoFilter = { from: "A1", to: "F1" };

  const rs = wb.addWorksheet("Resumo");
  rs.columns = [{ width: 22 }, { width: 18 }, { width: 18 }, { width: 18 }];
  rs.addRow(["Conta", "Entradas", "Saídas", "Saldo"]).font = { bold: true };
  const last = Math.max(rows.length + 1, 2);
  for (const scope of ["PF", "PJ"]) {
    const n = rs.rowCount + 1;
    rs.addRow([
      scope === "PF" ? "Pessoal (PF)" : "Empresa (PJ)",
      { formula: `SUMIFS(Transações!$F$2:$F$${last},Transações!$B$2:$B$${last},"${scope}",Transações!$F$2:$F$${last},">0")` },
      { formula: `SUMIFS(Transações!$F$2:$F$${last},Transações!$B$2:$B$${last},"${scope}",Transações!$F$2:$F$${last},"<0")` },
      { formula: `B${n}+C${n}` },
    ]);
  }
  for (let r = 2; r <= 3; r++) for (let c = 2; c <= 4; c++) rs.getCell(r, c).numFmt = BRL;

  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Evita injeção de fórmulas: textos iniciados por = + - @ viram texto literal no Excel. */
export function neutralizeFormula(text: string) {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}