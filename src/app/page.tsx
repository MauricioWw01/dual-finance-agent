import { requireUser } from "@/lib/auth";
import { formatBRL } from "@/lib/categorize";
import { budgetStatus, distributionYear, expensesByCategory, summary } from "@/lib/data";
import { analiseRetirada } from "@/lib/distribuicao";
import { budgetProgress } from "@/lib/budget";
import Link from "next/link";
import { buildMonthly, currentMonth, lastMonths, monthLabel, topCategories } from "@/lib/charts";
import { CategoryBars, MonthlyBars } from "@/components/charts";
import { getView } from "@/lib/view-server";

export const dynamic = "force-dynamic";

function Panel({ title, cls, t }: { title: string; cls: string; t: { in: number; out: number } }) {
  return (
    <section className={`card ${cls}`}>
      <h2>{title}</h2>
      <div className="big">{formatBRL(t.in - t.out)}</div>
      <p className="muted">Saldo (entradas − saídas)</p>
      <p><span className="in">Entradas {formatBRL(t.in)}</span> · <span className="out">Saídas {formatBRL(t.out)}</span></p>
    </section>
  );
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser();
  const scope = await getView(me.useMode); // null = as duas contas
  const sp = await searchParams;
  const contaParam = first(sp.conta) === "PF" || first(sp.conta) === "PJ" ? (first(sp.conta) as "PF" | "PJ") : undefined;
  const conta = scope ?? contaParam;
  const showPF = !scope || scope === "PF";
  const showPJ = !scope || scope === "PJ";
  const now = currentMonth();
  const mesParam = first(sp.mes);
  const mes = mesParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(mesParam) ? mesParam : now;

  const year = new Date().getFullYear();
  const [s, cats, budgetRows, dist] = await Promise.all([summary(me.id), expensesByCategory(me.id, mes, conta), budgetStatus(me.id, now), showPJ ? distributionYear(me.id, year) : null]);
  const retirada = dist && dist.takenCents > 0 ? analiseRetirada(dist.resultCents, dist.takenCents) : null;
  const budgetItems = budgetRows.filter((b) => !scope || b.scope === scope).map((b) => ({ ...b, ...budgetProgress(b.spentCents, b.limitCents) }));
  const alerts = budgetItems.filter((b) => b.state !== "ok");
  const months = lastMonths(now, 6);
  const tableMonths = [...new Set(s.monthly.filter((m) => !scope || m.scope === scope).map((m) => m.month))].slice(0, 6);
  const val = (month: string, sc: string, kind: string) => s.monthly.find((m) => m.month === month && m.scope === sc && m.kind === kind)?.total ?? 0;
  const gridCls = showPF && showPJ ? "grid" : "grid one";
  const chartGridCls = showPF && showPJ ? "grid" : "grid one chartone"; // um gráfico só: tamanho legível dentro do card

  return (
    <>
      <div className="titlebar">
        <h1>Visão geral{scope === "PF" ? " · Pessoal" : scope === "PJ" ? " · Empresa" : ""}</h1>
        <Link href="/conta" className="whoami" title={`Usuário: ${me.username}`}>{me.name}</Link>
      </div>
      <p className="muted">
        {scope === "PF" ? "Suas finanças pessoais." : scope === "PJ" ? "As finanças da empresa." : "Mantenha PF e PJ separadas: o dinheiro da empresa só chega até você como pró-labore."}
      </p>
      <div className={gridCls}>
        {showPF && <Panel title="Pessoal (PF)" cls="pf" t={s.PF} />}
        {showPJ && <Panel title="Empresa (PJ)" cls="pj" t={s.PJ} />}
      </div>

      {retirada && retirada.status !== "ok" && dist && (
        <section className={`card alert${retirada.status === "excedido" ? " over" : ""}`}>
          <h2>Retiradas de lucro em {year}</h2>
          <p>
            {retirada.status === "excedido"
              ? `Você retirou ${formatBRL(dist.takenCents)}, acima do resultado da empresa no ano (${formatBRL(dist.resultCents)}).`
              : `Você já retirou ${retirada.percentual}% do resultado da empresa no ano (${formatBRL(dist.takenCents)} de ${formatBRL(dist.resultCents)}).`}{" "}
            <Link href="/lucros">Ver distribuição de lucros</Link>
          </p>
        </section>
      )}

      {budgetItems.length > 0 && (
        <section className={`card alert${alerts.some((a) => a.state === "over") ? " over" : ""}`}>
          <h2>Orçamentos de {monthLabel(now)}</h2>
          {alerts.length === 0 ? (
            <p className="muted">Todos os {budgetItems.length} orçamentos estão dentro do limite. <Link href="/orcamento">Ver orçamento</Link></p>
          ) : (
            <>
              <ul className="alertlist">
                {alerts.map((a) => (
                  <li key={a.id}>
                    <strong>{a.category}</strong> <span className={`tag ${a.scope}`}>{a.scope}</span>{" "}
                    {a.state === "over" ? <span className="out">estourou: {formatBRL(-a.remainingCents)} acima do limite</span> : <span className="bstate warn">{a.pct}% do limite usado</span>}
                  </li>
                ))}
              </ul>
              <p><Link href="/orcamento">Ver orçamento</Link></p>
            </>
          )}
        </section>
      )}

      <section className="card">
        <h2>Entradas × saídas · últimos 6 meses</h2>
        <p className="legend"><span><i style={{ background: "var(--c-in)" }} />Entradas</span><span><i style={{ background: "var(--c-out)" }} />Saídas</span></p>
        <div className={chartGridCls}>
          {showPF && <MonthlyBars id="pf" title="Pessoal (PF)" data={buildMonthly(s.monthly, months, "PF")} />}
          {showPJ && <MonthlyBars id="pj" title="Empresa (PJ)" data={buildMonthly(s.monthly, months, "PJ")} />}
        </div>
      </section>

      <section className="card">
        <h2>Despesas por categoria · {monthLabel(mes)}</h2>
        <form method="get" className="row" style={{ marginBottom: ".8rem" }}>
          <label>Mês<input name="mes" type="month" defaultValue={mes} max={now} /></label>
          {!scope && <label>Conta<select name="conta" defaultValue={contaParam ?? ""}><option value="">PF + PJ</option><option value="PF">PF</option><option value="PJ">PJ</option></select></label>}
          <button>Atualizar</button>
        </form>
        <CategoryBars data={topCategories(cats, 6)} />
      </section>

      <section className="card">
        <h2>Fluxo de caixa mensal</h2>
        {tableMonths.length === 0 ? <p className="muted">Nenhuma transação ainda. Adicione em Transações.</p> : (
          <table>
            <thead>
              <tr>
                <th>Mês</th>
                {showPF && <><th>PF entradas</th><th>PF saídas</th></>}
                {showPJ && <><th>PJ entradas</th><th>PJ saídas</th></>}
              </tr>
            </thead>
            <tbody>{tableMonths.map((m) => (
              <tr key={m}>
                <td>{m}</td>
                {showPF && <><td>{formatBRL(val(m, "PF", "in"))}</td><td>{formatBRL(val(m, "PF", "out"))}</td></>}
                {showPJ && <><td>{formatBRL(val(m, "PJ", "in"))}</td><td>{formatBRL(val(m, "PJ", "out"))}</td></>}
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </>
  );
}
