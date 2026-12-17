import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { TransactionForm } from "@/components/forms";
import { formatBRL } from "@/lib/categorize";
import { filteredTotals, listCategoryNames, listTransactions } from "@/lib/data";
import { PAGE_SIZE, parseFilters, toQuery } from "@/lib/filters";
import { deleteTransaction } from "../actions";
import { getView } from "@/lib/view-server";
import { closedMonthSet } from "@/lib/lock-data";
import { monthBR } from "@/lib/validate";

export const dynamic = "force-dynamic";

export default async function Transacoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser();
  const scope = await getView(me.useMode);
  const sp = await searchParams;
  const f = parseFilters(sp);
  const closed = await closedMonthSet(me.id);
  const avisoMes = (Array.isArray(sp.mes) ? sp.mes[0] : sp.mes) ?? "";
  if (scope) f.scope = scope; // quem vê uma conta só nunca lista a outra
  const { page, ...where } = f;
  const [rows, totals, categories] = await Promise.all([
    listTransactions({ userId: me.id, ...where, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }),
    filteredTotals({ userId: me.id, ...where }),
    listCategoryNames(),
  ]);
  const pages = Math.max(1, Math.ceil(totals.count / PAGE_SIZE));
  const filtered = Boolean((!scope && f.scope) || f.kind || f.category || f.q || f.from || f.to);

  return (
    <>
      <h1>Transações</h1>
      {sp.aviso === "mes-fechado" && /^\d{4}-\d{2}$/.test(avisoMes) && <p className="out" role="status"><strong>O mês {monthBR(avisoMes)} está fechado: não dá para excluir lançamentos da empresa dele. Reabra em Fechamento para alterar.</strong></p>}
      <section className="card"><TransactionForm scope={scope} /></section>

      <section className="card">
        <h2>Filtrar e buscar</h2>
        <form method="get" className="row">
          <label>Busca<input name="q" defaultValue={f.q} placeholder="descrição" maxLength={100} /></label>
          {!scope && <label>Conta<select name="scope" defaultValue={f.scope ?? ""}><option value="">Todas</option><option value="PF">PF</option><option value="PJ">PJ</option></select></label>}
          <label>Tipo<select name="kind" defaultValue={f.kind ?? ""}><option value="">Todos</option><option value="in">Entradas</option><option value="out">Saídas</option></select></label>
          <label>Categoria<select name="category" defaultValue={f.category ?? ""}><option value="">Todas</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          <label>De<input name="from" type="date" defaultValue={f.from} /></label>
          <label>Até<input name="to" type="date" defaultValue={f.to} /></label>
          <button>Filtrar</button>
          {filtered && <Link href="/transacoes">Limpar</Link>}
        </form>
      </section>

      <section className="card">
        <p className="muted">
          {totals.count} {totals.count === 1 ? "transação" : "transações"}{filtered ? " no filtro" : ""} ·{" "}
          <span className="in">Entradas {formatBRL(totals.in)}</span> · <span className="out">Saídas {formatBRL(totals.out)}</span> · Saldo {formatBRL(totals.in - totals.out)}
          {" · "}<a href={`/api/export${toQuery(f)}`}>Exportar {filtered ? "resultado" : "tudo"} para Excel</a>
        </p>
        {rows.length === 0 ? <p className="muted">Nenhuma transação{filtered ? " para esse filtro" : ""}.</p> : (
          <table>
            <thead><tr><th>Data</th><th>Conta</th><th>Descrição</th><th>Categoria</th><th>Valor</th><th /></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td>{r.date}</td>
                <td><span className={`tag ${r.scope}`}>{r.scope}</span></td>
                <td>{r.description}</td>
                <td>{r.category ?? "—"}</td>
                <td className={r.kind}>{r.kind === "out" ? "−" : "+"}{formatBRL(r.amountCents)}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  {(r.scope === "PJ" || r.proLaboreId !== null || r.profitDistributionId !== null) && closed.has(r.date.slice(0, 7)) ? <span className="muted" title="Mês fechado em Fechamento">🔒 Mês fechado</span> : <>
                  <Link href={`/transacoes/${r.id}/editar`}>Editar</Link>
                  <form action={deleteTransaction} style={{ display: "inline" }}><input type="hidden" name="id" value={r.id} /><button className="link" aria-label="Excluir" title={r.proLaboreId ? "Exclui também o outro lado do pró-labore" : r.profitDistributionId ? "Exclui também o outro lado da retirada de lucro" : undefined}>Excluir</button></form>
                  </>}
                </td>
              </tr>
            ))}</tbody>
          </table>
        )}
        {pages > 1 && (
          <p className="row" style={{ marginTop: ".8rem" }}>
            {page > 1 && <Link href={`/transacoes${toQuery(f, { page: page - 1 })}`}>← Anterior</Link>}
            <span className="muted">Página {page} de {pages}</span>
            {page < pages && <Link href={`/transacoes${toQuery(f, { page: page + 1 })}`}>Próxima →</Link>}
          </p>
        )}
      </section>
    </>
  );
}