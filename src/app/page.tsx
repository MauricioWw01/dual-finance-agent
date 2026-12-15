import { requireUser } from "@/lib/auth";
import { formatBRL } from "@/lib/categorize";
import { budgetStatus, expensesByCategory, summary } from "@/lib/data";
import { budgetProgress } from "@/lib/budget";
import Link from "next/link";
import { buildMonthly, currentMonth, lastMonths, monthLabel, topCategories } from "@/lib/charts";
import { CategoryBars, MonthlyBars } from "@/components/charts";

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
  const sp = await searchParams;
  const conta = first(sp.conta) === "PF" || first(sp.conta) === "PJ" ? (first(sp.conta) as "PF" | "PJ") : undefined;
  const now = currentMonth();
  const mesParam = first(sp.mes);
  const mes = mesParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(mesParam) ? mesParam : now;

  const [s, cats, budgetRows] = await Promise.all([summary(me.id), expensesByCategory(me.id, mes, conta), budgetStatus(me.id, now)]);
  const budgetItems = budgetRows.map((b) => ({ ...b, ...budgetProgress(b.spentCents, b.limitCents) }));
  const alerts = budgetItems.filter((b) => b.state !== "ok");
  const months = lastMonths(now, 6);
  const tableMonths = [...new Set(s.monthly.map((m) => m.month))].slice(0, 6);
  const val = (month: string, scope: string, kind: string) => s.monthly.find((m) => m.month === month && m.scope === scope && m.kind === kind)?.total ?? 0;

  return (
    <>
      <h1>Visão geral</h1>
      <p className="muted">Mantenha PF e PJ separadas: o dinheiro da empresa só chega até você como pró-labore.</p>
      <div className="grid">
        <Panel title="Pessoal (PF)" cls="pf" t={s.PF} />
        <Panel title="Empresa (PJ)" cls="pj" t={s.PJ} />
      </div>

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
        <div className="grid">
          <MonthlyBars id="pf" title="Pessoal (PF)" data={buildMonthly(s.monthly, months, "PF")} />
          <MonthlyBars id="pj" title="Empresa (PJ)" data={buildMonthly(s.monthly, months, "PJ")} />
        </div>
      </section>

      <section className="card">
        <h2>Despesas por categoria · {monthLabel(mes)}</h2>
        <form method="get" className="row" style={{ marginBottom: ".8rem" }}>
          <label>Mês<input name="mes" type="month" defaultValue={mes} max={now} /></label>
          <label>Conta<select name="conta" defaultValue={conta ?? ""}><option value="">PF + PJ</option><option value="PF">PF</option><option value="PJ">PJ</option></select></label>
          <button>Atualizar</button>
        </form>
        <CategoryBars data={topCategories(cats, 6)} />
      </section>

      <section className="card">
        <h2>Fluxo de caixa mensal</h2>
        {tableMonths.length === 0 ? <p className="muted">Nenhuma transação ainda. Adicione em Transações.</p> : (
          <table>
            <thead><tr><th>Mês</th><th>PF entradas</th><th>PF saídas</th><th>PJ entradas</th><th>PJ saídas</th></tr></thead>
            <tbody>{tableMonths.map((m) => (
              <tr key={m}><td>{m}</td><td>{formatBRL(val(m, "PF", "in"))}</td><td>{formatBRL(val(m, "PF", "out"))}</td><td>{formatBRL(val(m, "PJ", "in"))}</td><td>{formatBRL(val(m, "PJ", "out"))}</td></tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </>
  );
}