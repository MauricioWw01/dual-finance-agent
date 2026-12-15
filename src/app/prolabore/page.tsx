import { requireUser } from "@/lib/auth";
import { ProLaboreForm } from "@/components/forms";
import { formatBRL } from "@/lib/categorize";
import { listProLabore } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function ProLabore() {
  const me = await requireUser();
  const rows = await listProLabore(me.id);
  return (
    <>
      <h1>PrÃ³-labore</h1>
      <p className="muted">Registrar um prÃ³-labore cria a saÃ­da na PJ e a entrada correspondente na PF, mantendo as contas separadas.</p>
      <section className="card"><ProLaboreForm /></section>
      <section className="card">
        {rows.length === 0 ? <p className="muted">Nenhum prÃ³-labore registrado.</p> : (
          <table>
            <thead><tr><th>MÃªs</th><th>Valor</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id}><td>{r.month}</td><td>{formatBRL(r.amountCents)}</td></tr>)}</tbody>
          </table>
        )}
      </section>
    </>
  );
}