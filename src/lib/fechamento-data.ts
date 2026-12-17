import { currentMonth } from "@/lib/charts";
import { listProLabore, listTransactions } from "@/lib/data";
import { analiseRetirada } from "@/lib/distribuicao";
import { checkPairs, findPendencias, marginPct, type FechRow } from "@/lib/fechamento";
import { buildScopeReport, resolvePeriod } from "@/lib/report";

/** Tudo que o assistente de fechamento (e a ação de concluir) precisa saber sobre o mês de uma empresa. */
export async function loadFechamento(userId: number, mesParam: string | undefined) {
  const period = resolvePeriod(mesParam, undefined, currentMonth());
  const mes = period.key;
  const yearStart = `${mes.slice(0, 4)}-01-01`;
  const [monthRowsRaw, ytdRowsRaw, labores] = await Promise.all([
    listTransactions({ userId, from: period.from, to: period.to, limit: 5000 }),
    listTransactions({ userId, scope: "PJ", from: yearStart, to: period.to, limit: 20000 }),
    listProLabore(userId),
  ]);
  const rows = monthRowsRaw as FechRow[];
  const pj = buildScopeReport(rows.filter((r) => r.scope === "PJ"));
  const ytd = buildScopeReport(ytdRowsRaw.filter((r) => r.scope === "PJ"));
  return {
    period,
    mes,
    rows,
    pj,
    ytd,
    pend: findPendencias(rows),
    pairs: checkPairs(rows),
    laboreMes: labores.find((l) => l.month === mes) ?? null,
    retMes: analiseRetirada(pj.resultCents, pj.distributionCents),
    retYtd: analiseRetirada(ytd.resultCents, ytd.distributionCents),
    margin: marginPct(pj.resultCents, pj.inCents),
  };
}
