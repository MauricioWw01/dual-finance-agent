import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { GoalForm } from "@/components/forms";
import { formatBRL } from "@/lib/categorize";
import { listGoals } from "@/lib/data";
import { getView } from "@/lib/view-server";
import { pctOf } from "@/lib/percent";
import { contributeGoal, deleteGoal } from "../actions";

export const dynamic = "force-dynamic";

export default async function Metas() {
  const me = await requireUser();
  const scope = await getView(me.useMode);
  const rows = (await listGoals(me.id)).filter((g) => !scope || g.scope === scope);
  return (
    <>
      <h1>Metas</h1>
      <section className="card"><GoalForm scope={scope} /></section>
      {rows.length === 0 && <p className="muted">Nenhuma meta criada.</p>}
      {rows.map((g) => {
        const pct = Math.min(100, pctOf(g.savedCents, g.targetCents)); // 100% só quando a meta foi realmente atingida
        return (
          <section key={g.id} className={`card ${g.scope.toLowerCase()}`}>
            <h2>{g.name} <span className={`tag ${g.scope}`}>{g.scope}</span></h2>
            <p>{formatBRL(g.savedCents)} de {formatBRL(g.targetCents)} ({pct}%)</p>
            <div className="bar"><i style={{ width: `${pct}%` }} /></div>
            <form action={contributeGoal} className="row" style={{ marginTop: ".6rem" }}>
              <input type="hidden" name="id" value={g.id} />
              <input name="amount" inputMode="decimal" placeholder="Aporte (R$)" aria-label="Aporte (R$)" required />
              <button>Aportar</button>
            </form>
            <div style={{ margin: ".4rem 0 0" }}>
              <Link href={`/metas/${g.id}/editar`}>Editar meta</Link>
              <form action={deleteGoal} style={{ display: "inline" }}><input type="hidden" name="id" value={g.id} /><button className="link">Excluir meta</button></form>
            </div>
          </section>
        );
      })}
    </>
  );
}