import type { Kind, Scope } from "@/db/schema";
import { MAX_CENTS } from "./validate";

export type ParsedRow = { date: string; description: string; amountCents: number; kind: Kind };
export type PreviewRow = ParsedRow & { category: string; duplicate: boolean };
export type ParseResult = { rows: ParsedRow[]; skipped: number; error?: string };
export type PreviewState = { error?: string; rows?: PreviewRow[]; scope?: Scope; skipped?: number; fileName?: string; categories?: string[] } | null;
export type ImportState = { error?: string; imported?: number } | null;

export const MAX_ROWS = 2000;

/** Extratos brasileiros costumam vir em UTF-8 ou Windows-1252 (ISO-8859-1). */
export function decodeBytes(buf: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf).replace(/^\uFEFF/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

function detectDelimiter(text: string): string {
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 20);
  let best = ";", bestScore = -1;
  for (const d of [";", ",", "\t"]) {
    let score = 0;
    for (const line of lines) {
      let inQ = false;
      for (const ch of line) {
        if (ch === '"') inQ = !inQ;
        else if (ch === d && !inQ) score++;
      }
    }
    if (score > bestScore) (best = d), (bestScore = score);
  }
  return best;
}

/** Divide em registros respeitando aspas (inclusive quebras de linha dentro de campos). */
export function splitRecords(text: string, delim: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [], field = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') {
        if (text[i + 1] === '"') (field += '"'), i++;
        else inQ = false;
      } else field += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === delim) (row.push(field), (field = ""));
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((c) => c.trim())) out.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => c.trim())) out.push(row);
  return out;
}

export function parseDate(raw: string): string | null {
  const s = raw.trim();
  let y: number, m: number, d: number, match: RegExpMatchArray | null;
  if ((match = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/))) [y, m, d] = [+match[1], +match[2], +match[3]];
  else if ((match = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?:\s.*)?$/))) {
    [d, m] = [+match[1], +match[2]];
    y = match[3].length === 2 ? 2000 + +match[3] : +match[3];
  } else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Valor com sinal em centavos: "1.234,56", "-1234.56", "R$ 10,00", "(50,00)", "50,00 D". */
export function parseAmount(raw: string): number | null {
  let s = raw.trim().replace(/R\$|\s/g, "");
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) (neg = true), (s = s.slice(1, -1));
  if (/[dD]$/.test(s)) (neg = true), (s = s.slice(0, -1));
  else if (/[cC]$/.test(s)) s = s.slice(0, -1);
  if (s.startsWith("-")) (neg = !neg), (s = s.slice(1));
  else if (s.startsWith("+")) s = s.slice(1);
  if (s.endsWith("-")) (neg = !neg), (s = s.slice(0, -1));
  if (!/^[\d.,]+$/.test(s)) return null;
  const lastComma = s.lastIndexOf(","), lastDot = s.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    s = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lastComma >= 0) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, ""); // 1.234 -> 1234 (milhar pt-BR)
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  const cents = Math.round(n * 100);
  return neg ? -cents : cents;
}

type Cols = { date: number; desc: number; amount: number; debit: number; credit: number; type: number };

function findHeader(records: string[][]): { idx: number; cols: Cols } | null {
  for (let i = 0; i < Math.min(records.length, 30); i++) {
    const h = records[i].map(norm);
    const find = (pred: (x: string) => boolean) => h.findIndex(pred);
    const date = find((x) => x === "data" || x === "date") >= 0 ? find((x) => x === "data" || x === "date") : find((x) => x.startsWith("data") || x.includes("date") || x.startsWith("dt"));
    const desc = find((x) => !x.includes("data") && /(descricao|historico|lancamento|memo|description|detalhe|estabelecimento|titulo)/.test(x));
    const debit = find((x) => /(debito|saida)/.test(x));
    const credit = find((x) => /(credito|entrada)/.test(x));
    const amount = find((x) => /(valor|amount)/.test(x) && !x.includes("saldo"));
    const type = find((x) => x === "tipo" || x === "natureza" || x === "d/c");
    if (date >= 0 && (amount >= 0 || debit >= 0 || credit >= 0)) return { idx: i, cols: { date, desc, amount, debit, credit, type } };
  }
  return null;
}

export function parseStatement(text: string): ParseResult {
  const records = splitRecords(text, detectDelimiter(text));
  const header = findHeader(records);
  if (!header) {
    return { rows: [], skipped: 0, error: "Não encontrei as colunas do extrato. O CSV precisa ter cabeçalho com Data, Descrição/Histórico e Valor (ou Débito/Crédito)." };
  }
  const { cols } = header;
  const rows: ParsedRow[] = [];
  let skipped = 0;
  for (const rec of records.slice(header.idx + 1)) {
    const date = parseDate(rec[cols.date] ?? "");
    let signed: number | null = null;
    if (cols.amount >= 0) signed = parseAmount(rec[cols.amount] ?? "");
    if ((signed === null || signed === 0) && (cols.debit >= 0 || cols.credit >= 0)) {
      const deb = cols.debit >= 0 ? parseAmount(rec[cols.debit] ?? "") : null;
      const cre = cols.credit >= 0 ? parseAmount(rec[cols.credit] ?? "") : null;
      if (deb) signed = -Math.abs(deb);
      else if (cre) signed = Math.abs(cre);
    } else if (signed !== null && cols.type >= 0) {
      const t = norm(rec[cols.type] ?? "");
      if (/^(d|debito|saida|despesa)/.test(t)) signed = -Math.abs(signed);
      else if (/^(c|credito|entrada|receita)/.test(t)) signed = Math.abs(signed);
    }
    // valor acima do que o sistema aceita: ignora a linha (senão o lote inteiro seria recusado ao importar)
    if (!date || !signed || Math.abs(signed) > MAX_CENTS) {
      skipped++;
      continue;
    }
    const description = (cols.desc >= 0 ? (rec[cols.desc] ?? "") : "").replace(/\s+/g, " ").trim().slice(0, 200) || "Sem descrição";
    rows.push({ date, description, amountCents: Math.abs(signed), kind: signed < 0 ? "out" : "in" });
  }
  return { rows, skipped };
}

export const dupKey = (r: { date: string; kind: string; amountCents: number; description: string }) =>
  `${r.date}|${r.kind}|${r.amountCents}|${r.description.toLowerCase()}`;
/** Categoria final de uma linha importada: a que o usuário digitou (se houver), senão a sugerida; vazia vira "Outros". */
export function finalCategory(suggested: string, edited?: string): string {
  const v = (edited === undefined ? suggested : edited).trim().replace(/\s+/g, " ");
  return v === "" ? "Outros" : v;
}