import { requireUser } from "@/lib/auth";
import { formatBRL } from "@/lib/categorize";
import { budgetStatus, listExpenseCategoryNames } from "@/lib/data";
import { budgetProgress } from "@/lib/budget";
import { currentMonth, monthLabel } from "@/lib/charts";
import { BudgetForm } from "@/components/forms";
import { deleteBudget } from "../budget-actions";
import { getView } from "@/lib/view-server";

export const dynamic = "force-dynamic";

const STATE_TEXT = { ok: "Dentro do orçamento", warn: "Atenção: perto do limite", over: "Estourou o orçamento" } as const;

export default async function Orcamento({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const raw = Array.isArray(sp.mes) ? sp.mes[0] : sp.mes;
  const now = currentMonth();
  const mes = raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) ? raw : now;
  const scope = await getView(me.useMode);
  const [all, names] = await Promise.all([budgetStatus(me.id, mes), listExpenseCategoryNames()]);
  const rows = all.filter((b) => !scope || b.scope === scope);

  return (
    <>
      <h1>Orçamento por categoria</h1>
      <p className="muted">Defina um limite mensal para uma categoria de despesa. O limite vale para todos os meses; o gasto é o de {monthLabel(mes)}.</p>
      <section className="card"><h2>Novo limite</h2><BudgetForm categories={names} scope={scope} /></section>

      <section className="card">
        <form method="get" className="row">
          <label>Mês<input name="mes" type="month" defaultValue={mes} max={now} /></label>
          <button>Ver mês</button>
        </form>
      </section>

      {rows.length === 0 && <p className="muted">Nenhum orçamento definido ainda.</p>}
      {rows.map((b) => {
        const p = budgetProgress(b.spentCents, b.limitCents);
        return (
          <section key={b.id} className={`card ${b.scope.toLowerCase()}`}>
            <h2>{b.category} <span className={`tag ${b.scope}`}>{b.scope}</span></h2>
            <p>{formatBRL(b.spentCents)} de {formatBRL(b.limitCents)} ({p.pct}%)</p>
            <div className={`bar ${p.state}`} role="progressbar" aria-valuenow={Math.min(p.pct, 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${b.category}: ${p.pct}% do limite`}>
              <i style={{ width: `${Math.min(p.pct, 100)}%` }} />
            </div>
            <p className={`bstate ${p.state}`}>
              {STATE_TEXT[p.state]} · {p.remainingCents >= 0 ? `restam ${formatBRL(p.remainingCents)}` : `${formatBRL(-p.remainingCents)} acima do limite`}
            </p>
            <form action={deleteBudget}><input type="hidden" name="id" value={b.id} /><button className="link">Excluir orçamento</button></form>
          </section>
        );
      })}
    </>
  );
}