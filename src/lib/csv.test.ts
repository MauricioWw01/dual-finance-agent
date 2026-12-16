import { describe, expect, it } from "vitest";
import { decodeBytes, parseAmount, parseDate, parseStatement, finalCategory } from "./csv";

describe("parseAmount", () => {
  it("entende formatos brasileiros e internacionais", () => {
    expect(parseAmount("1.234,56")).toBe(123456);
    expect(parseAmount("-1234.56")).toBe(-123456);
    expect(parseAmount("R$ 10,00")).toBe(1000);
    expect(parseAmount("(50,00)")).toBe(-5000);
    expect(parseAmount("50,00 D")).toBe(-5000);
    expect(parseAmount("50,00 C")).toBe(5000);
    expect(parseAmount("1,234.50")).toBe(123450);
    expect(parseAmount("1.234")).toBe(123400);
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("")).toBeNull();
  });
});

describe("parseDate", () => {
  it("aceita dd/mm/aaaa, dd/mm/aa e ISO; rejeita inválidas", () => {
    expect(parseDate("05/12/2026")).toBe("2026-12-05");
    expect(parseDate("5-1-26")).toBe("2026-01-05");
    expect(parseDate("2026-12-05T10:00:00")).toBe("2026-12-05");
    expect(parseDate("31/02/2026")).toBeNull();
    expect(parseDate("Saldo")).toBeNull();
  });
});

describe("parseStatement", () => {
  it("coluna única de valor com sinal, separador ; e linhas de lixo antes do cabeçalho", () => {
    const csv = "Extrato Conta Corrente\nAgência 1234\n\nData;Histórico;Valor;Saldo\n01/12/2026;PIX RECEBIDO CLIENTE;1.500,00;1.500,00\n02/12/2026;SUPERMERCADO EXTRA;-250,30;1.249,70\nSALDO FINAL;;;1.249,70\n";
    const r = parseStatement(csv);
    expect(r.error).toBeUndefined();
    expect(r.rows).toEqual([
      { date: "2026-12-01", description: "PIX RECEBIDO CLIENTE", amountCents: 150000, kind: "in" },
      { date: "2026-12-02", description: "SUPERMERCADO EXTRA", amountCents: 25030, kind: "out" },
    ]);
    expect(r.skipped).toBe(1);
  });
  it("colunas separadas de débito e crédito", () => {
    const csv = "Data,Descrição,Débito,Crédito\n03/12/2026,Tarifa,10.50,\n04/12/2026,Venda,,300.00\n";
    const r = parseStatement(csv);
    expect(r.rows.map((x) => [x.kind, x.amountCents])).toEqual([["out", 1050], ["in", 30000]]);
  });
  it("campos entre aspas com vírgulas e coluna tipo", () => {
    const csv = 'date,description,amount,tipo\n2026-12-05,"Padaria, Pão & Cia",12.00,Débito\n2026-12-06,"Salário",3000.00,Crédito\n';
    const r = parseStatement(csv);
    expect(r.rows[0]).toMatchObject({ description: "Padaria, Pão & Cia", kind: "out", amountCents: 1200 });
    expect(r.rows[1]).toMatchObject({ kind: "in", amountCents: 300000 });
  });
  it("erro claro quando não há cabeçalho reconhecível", () => {
    expect(parseStatement("foo;bar\n1;2").error).toMatch(/colunas/);
  });
  it("decodifica Windows-1252", () => {
    const bytes = new Uint8Array([0x48, 0x69, 0x73, 0x74, 0xf3, 0x72, 0x69, 0x63, 0x6f]); // "Histórico" em latin1
    expect(decodeBytes(bytes.buffer)).toBe("Histórico");
  });
});
describe("finalCategory", () => {
  it("usa a sugerida quando não houve edição", () => expect(finalCategory("Transporte")).toBe("Transporte"));
  it("usa a digitada, sem espaços sobrando", () => expect(finalCategory("Outros", "  Alimentação   fora ")).toBe("Alimentação fora"));
  it("campo apagado vira Outros", () => {
    expect(finalCategory("Transporte", "")).toBe("Outros");
    expect(finalCategory("Transporte", "   ")).toBe("Outros");
  });

  it("ignora linha com valor acima do limite do sistema (não derruba o lote)", () => {
    const r = parseStatement("Data;Descrição;Valor\n10/05/2026;NORMAL;-10,00\n10/05/2026;GIGANTE;-30.000.000,00\n10/05/2026;LIMITE;-21.474.836,47\n10/05/2026;UM CENTAVO ACIMA;-21.474.836,48");
    expect(r.rows.map((x) => x.description)).toEqual(["NORMAL", "LIMITE"]);
    expect(r.skipped).toBe(2);
  });
});