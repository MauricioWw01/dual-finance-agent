import { requireUser } from "@/lib/auth";
import { formatBRL } from "@/lib/categorize";
import { currentMonth } from "@/lib/charts";
import { listDistributions, listProLabore, listTransactions } from "@/lib/data";
import { DISTRIBUTION_LABEL, analiseRetirada } from "@/lib/distribuicao";
import { buildScopeReport, resolvePeriod, type ScopeReport } from "@/lib/report";
import { getView } from "@/lib/view-server";
import { showProLabore } from "@/lib/view";
import { PrintButton } from "@/components/print-button";
import type { Scope } from "@/db/schema";

export const dynamic = "force-dynamic";

const SCOPE_NAME: Record<Scope, string> = { PF: "Pessoal (PF)", PJ: "Empresa (PJ)" };
const DETAIL_LIMIT = 500;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const dateBR = (d: string) => d.split("-").reverse().join("/");
const todayBR = () => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date());

function CategoryTable({ title, rows }: { title: string; rows: ScopeReport["outByCategory"] }) {
  return (
    <div>
      <h3>{title}</h3>
      {rows.length === 0 ? <p className="muted">Nenhum lançamento.</p> : (
        <table>
          <thead><tr><th>Categoria</th><th>Valor</th><th>%</th></tr></thead>
          <tbody>{rows.map((c) => <tr key={c.name}><td>{c.name}</td><td>{formatBRL(c.totalCents)}</td><td>{c.pct}%</td></tr>)}</tbody>
        </table>
      )}
    </div>
  );
}

export default async function Relatorios({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const view = await getView(me.useMode);
  const now = currentMonth();
  const period = resolvePeriod(first(sp.mes), first(sp.ano), now);
  const scopes: Scope[] = view ? [view] : ["PF", "PJ"];

  const [rows, labores, dists] = await Promise.all([
    listTransactions({ userId: me.id, scope: view ?? undefined, from: period.from, to: period.to, limit: 5000 }),
    listProLabore(me.id),
    listDistributions(me.id),
  ]);
  const reports = Object.fromEntries(scopes.map((s) => [s, buildScopeReport(rows.filter((r) => r.scope === s))])) as Record<Scope, ScopeReport>;
  const accountLabel = view ? SCOPE_NAME[view] : "Pessoal + Empresa";
  const withCompany = scopes.includes("PJ") && showProLabore(view);
  const periodLabores = labores.filter((l) => l.month >= period.from.slice(0, 7) && l.month <= period.to.slice(0, 7)).sort((a, b) => a.month.localeCompare(b.month));
  const periodDists = dists.filter((d) => d.date >= period.from && d.date <= period.to).sort((a, b) => a.date.localeCompare(b.date));
  const taken = periodDists.reduce((s, d) => s + d.amountCents, 0);
  const retirada = withCompany ? analiseRetirada(reports.PJ.resultCents, taken) : null;
  const exportScope = view ? `&scope=${view}` : "";
  const exportHref = `/api/export?from=${period.from}&to=${period.to}${exportScope}`;

  return (
    <>
      <h1 className="noprint">Relatórios</h1>
      <p className="muted noprint">Resumo do período por conta e categoria, com pró-labore e retiradas de lucro da empresa. Use &quot;Imprimir / Salvar em PDF&quot; para gerar o PDF ou &quot;Baixar Excel&quot; para a planilha completa dos lançamentos. O que aparece depende da conta escolhida no topo (Tudo, Pessoal ou Empresa).</p>

      <section className="card noprint">
        <div className="row" style={{ gap: "2rem", flexWrap: "wrap" }}>
          <form method="get" className="row"><label>Relatório mensal<input name="mes" type="month" defaultValue={period.kind === "month" ? period.key : now} max={now} /></label><button>Gerar</button></form>
          <form method="get" className="row"><label>Relatório anual<input name="ano" type="number" min={2000} max={2100} defaultValue={period.kind === "year" ? period.key : now.slice(0, 4)} /></label><button>Gerar</button></form>
        </div>
        <div className="row" style={{ marginTop: ".8rem" }}><PrintButton /><a href={exportHref} className="btnlink">Baixar Excel</a></div>
      </section>

      <section className="report">
        <header className="reporthead">
          <h2>{period.kind === "month" ? "Relatório mensal" : "Relatório anual"} — {period.label}</h2>
          <p className="muted">Conta: {accountLabel} · Usuário: {me.name} · Gerado em {todayBR()}</p>
        </header>

        {scopes.map((s) => {
          const r = reports[s];
          return (
            <div key={s} className="card">
              <h2>{SCOPE_NAME[s]}</h2>
              <p><strong>Entradas:</strong> {formatBRL(r.inCents)} · <strong>Saídas:</strong> {formatBRL(r.outCents)} · <strong>Saldo:</strong> <span className={r.balanceCents < 0 ? "out" : ""}>{formatBRL(r.balanceCents)}</span> · {r.count} lançamentos</p>
              <div className="grid">
                <CategoryTable title="Entradas por categoria" rows={r.inByCategory} />
                <CategoryTable title="Saídas por categoria" rows={r.outByCategory} />
              </div>
            </div>
          );
        })}

        {withCompany && retirada && (
          <div className="card">
            <h2>Empresa: pró-labore e retiradas de lucro</h2>
            <p><strong>Pró-labore no período:</strong> {formatBRL(reports.PJ.proLaboreCents)} · <strong>Retiradas de lucro:</strong> {formatBRL(taken)} · <strong>Resultado da empresa:</strong> {formatBRL(reports.PJ.resultCents)}</p>
            <p className="muted">O resultado é a entrada da empresa menos as saídas (pró-labore incluído, retiradas de lucro fora). É uma estimativa de caixa, não o lucro contábil.</p>
            <p>
              {retirada.status === "excedido" && <strong className="out">As retiradas passaram do resultado do período{retirada.excessoCents > 0 ? ` em ${formatBRL(retirada.excessoCents)}` : ""}. Converse com seu contador sobre como tratar o excedente.</strong>}
              {retirada.status === "atencao" && <strong>Atenção: as retiradas já são {retirada.percentual}% do resultado do período.</strong>}
              {retirada.status === "ok" && <span>Retiradas dentro do resultado{retirada.percentual !== null ? ` (${retirada.percentual}%)` : ""}.</span>}
            </p>
            <div className="grid">
              <div>
                <h3>Pró-labore</h3>
                {periodLabores.length === 0 ? <p className="muted">Nenhum pró-labore no período.</p> : (
                  <table><thead><tr><th>Mês</th><th>Valor</th></tr></thead><tbody>{periodLabores.map((l) => <tr key={l.id}><td>{l.month.split("-").reverse().join("/")}</td><td>{formatBRL(l.amountCents)}</td></tr>)}</tbody></table>
                )}
              </div>
              <div>
                <h3>Retiradas de lucro</h3>
                {periodDists.length === 0 ? <p className="muted">Nenhuma retirada no período.</p> : (
                  <table><thead><tr><th>Data</th><th>Tipo</th><th>Valor</th></tr></thead><tbody>{periodDists.map((d) => <tr key={d.id}><td>{dateBR(d.date)}</td><td>{DISTRIBUTION_LABEL[d.kind]}</td><td>{formatBRL(d.amountCents)}</td></tr>)}</tbody></table>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="card">
          <h2>Lançamentos do período</h2>
          {rows.length === 0 ? <p className="muted">Nenhum lançamento no período.</p> : (
            <table>
              <thead><tr><th>Data</th>{!view && <th>Conta</th>}<th>Descrição</th><th>Categoria</th><th>Valor</th></tr></thead>
              <tbody>
                {rows.slice(0, DETAIL_LIMIT).map((t) => (
                  <tr key={t.id}><td>{dateBR(t.date)}</td>{!view && <td>{t.scope}</td>}<td>{t.description}</td><td>{t.category ?? "—"}</td><td className={t.kind === "out" ? "out" : ""}>{t.kind === "out" ? "−" : "+"}{formatBRL(t.amountCents)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          {rows.length > DETAIL_LIMIT && <p className="muted">Mostrando os {DETAIL_LIMIT} lançamentos mais recentes de {rows.length}. O Excel traz todos.</p>}
        </div>
      </section>
    </>
  );
}
