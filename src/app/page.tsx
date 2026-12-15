import { requireUser } from "@/lib/auth";
import { formatBRL } from "@/lib/categorize";
import { summary } from "@/lib/data";

export const dynamic = "force-dynamic";

function Panel({ title, cls, t }: { title: string; cls: string; t: { in: number; out: number } }) {
  return (
    <section className={`card ${cls}`}>
      <h2>{title}</h2>
      <div className="big">{formatBRL(t.in - t.out)}</div>
      <p className="muted">Saldo (entradas âˆ’ saÃ­das)</p>
      <p><span className="in">Entradas {formatBRL(t.in)}</span> Â· <span className="out">SaÃ­das {formatBRL(t.out)}</span></p>
    </section>
  );
}

export default async function Home() {
  const me = await requireUser();
  const s = await summary(me.id);
  const months = [...new Set(s.monthly.map((m) => m.month))].slice(0, 6);
  const val = (month: string, scope: string, kind: string) => s.monthly.find((m) => m.month === month && m.scope === scope && m.kind === kind)?.total ?? 0;
  return (
    <>
      <h1>VisÃ£o geral</h1>
      <p className="muted">Mantenha PF e PJ separadas: o dinheiro da empresa sÃ³ chega atÃ© vocÃª como prÃ³-labore.</p>
      <div className="grid">
        <Panel title="Pessoal (PF)" cls="pf" t={s.PF} />
        <Panel title="Empresa (PJ)" cls="pj" t={s.PJ} />
      </div>
      <section className="card">
        <h2>Fluxo de caixa mensal</h2>
        {months.length === 0 ? <p className="muted">Nenhuma transaÃ§Ã£o ainda. Adicione em TransaÃ§Ãµes.</p> : (
          <table>
            <thead><tr><th>MÃªs</th><th>PF entradas</th><th>PF saÃ­das</th><th>PJ entradas</th><th>PJ saÃ­das</th></tr></thead>
            <tbody>{months.map((m) => (
              <tr key={m}><td>{m}</td><td>{formatBRL(val(m, "PF", "in"))}</td><td>{formatBRL(val(m, "PF", "out"))}</td><td>{formatBRL(val(m, "PJ", "in"))}</td><td>{formatBRL(val(m, "PJ", "out"))}</td></tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </>
  );
}