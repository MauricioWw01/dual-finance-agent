import { listProLabore, listTransactions } from "@/lib/data";
import { parseMoneyAllowZero } from "@/lib/categorize";
import { estimarImpostos, type AnexoEscolha } from "@/lib/tax-simples";

function shiftMonth(mes: string, delta: number): string {
  const [y, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function parseAnexo(v: string | undefined): AnexoEscolha {
  return v === "III" || v === "V" ? v : "auto";
}

/** Estimativa de DAS, INSS e IRRF do mês, a partir do que está lançado no MPilot. */
export async function loadImpostos(userId: number, mes: string, receitaMesCents: number, proLaboreMesCents: number, anexoParam: string | undefined, folhaParam: string | undefined) {
  const from = `${shiftMonth(mes, -12)}-01`;
  const prevMes = shiftMonth(mes, -1);
  const to = `${prevMes}-${String(new Date(Date.UTC(Number(prevMes.slice(0, 4)), Number(prevMes.slice(5, 7)), 0)).getUTCDate()).padStart(2, "0")}`;
  const [rows, labores] = await Promise.all([
    listTransactions({ userId, scope: "PJ", from, to, limit: 20000 }),
    listProLabore(userId),
  ]);
  const inRows = rows.filter((r) => r.kind === "in");
  const receitaAnteriores = inRows.reduce((s, r) => s + r.amountCents, 0);
  const earliest = rows.reduce<string | null>((min, r) => (min === null || r.date < min ? r.date : min), null);
  const mesesAnteriores = earliest ? Math.min(12, (Number(mes.slice(0, 4)) - Number(earliest.slice(0, 4))) * 12 + Number(mes.slice(5, 7)) - Number(earliest.slice(5, 7))) : 0;
  const fromM = shiftMonth(mes, -12);
  const toM = shiftMonth(mes, -1);
  const proLabore12 = labores.filter((l) => l.month >= fromM && l.month <= toM).reduce((s, l) => s + l.amountCents, 0);
  const folhaExtraRaw = folhaParam ? parseMoneyAllowZero(folhaParam) : null;
  const folhaExtra = folhaExtraRaw ?? 0;
  const anexo = parseAnexo(anexoParam);
  const estimativa = estimarImpostos({
    receitaMesCents,
    receitaAnterioresCents: receitaAnteriores,
    mesesAnteriores,
    proLaboreMesCents,
    folha12Cents: proLabore12 + folhaExtra,
    anexo,
  });
  return { estimativa, anexoEscolhido: anexo, folhaExtraCents: folhaExtra, folhaInvalida: !!folhaParam && folhaExtraRaw === null, proLabore12Cents: proLabore12, mesesAnteriores };
}
