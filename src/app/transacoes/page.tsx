import { requireUser } from "@/lib/auth";
import { TransactionForm } from "@/components/forms";
import { formatBRL } from "@/lib/categorize";
import { listTransactions } from "@/lib/data";
import { deleteTransaction } from "../actions";

export const dynamic = "force-dynamic";

export default async function Transacoes() {
  const me = await requireUser();
  const rows = await listTransactions({ userId: me.id });
  return (
    <>
      <h1>Transações</h1>
      <section className="card"><TransactionForm /></section>
      <section className="card">
        <h2>Exportar para Excel</h2>
        <form action="/api/export" method="get" className="row">
          <label>Conta<select name="scope" defaultValue=""><option value="">Todas</option><option value="PF">Pessoal (PF)</option><option value="PJ">Empresa (PJ)</option></select></label>
          <label>De<input name="from" type="date" /></label>
          <label>Até<input name="to" type="date" /></label>
          <button>Baixar .xlsx</button>
        </form>
      </section>
      <section className="card">
        {rows.length === 0 ? <p className="muted">Nenhuma transação.</p> : (
          <table>
            <thead><tr><th>Data</th><th>Conta</th><th>Descrição</th><th>Categoria</th><th>Valor</th><th /></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td>{r.date}</td>
                <td><span className={`tag ${r.scope}`}>{r.scope}</span></td>
                <td>{r.description}</td>
                <td>{r.category ?? "—"}</td>
                <td className={r.kind}>{r.kind === "out" ? "−" : "+"}{formatBRL(r.amountCents)}</td>
                <td><form action={deleteTransaction}><input type="hidden" name="id" value={r.id} /><button className="link" aria-label="Excluir">Excluir</button></form></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </>
  );
}