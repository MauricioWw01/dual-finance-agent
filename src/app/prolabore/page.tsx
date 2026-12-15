import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ProLaboreForm } from "@/components/forms";
import { formatBRL } from "@/lib/categorize";
import { listProLabore } from "@/lib/data";
import { getView } from "@/lib/view-server";
import { showProLabore } from "@/lib/view";

export const dynamic = "force-dynamic";

export default async function ProLabore() {
  const me = await requireUser();
  const view = await getView(me.useMode);
  if (!showProLabore(view)) redirect("/"); // pró-labore é da empresa: não aparece na visão pessoal
  const rows = await listProLabore(me.id);
  return (
    <>
      <h1>Pró-labore</h1>
      <p className="muted">Registrar um pró-labore cria a saída na PJ e a entrada correspondente na PF, mantendo as contas separadas.</p>
      {me.useMode === "pj" && <p className="muted">A entrada correspondente fica guardada na conta pessoal, que você não usa neste modo. Se um dia escolher o modo Pessoal + Empresa em Minha conta, ela aparece lá.</p>}
      <section className="card"><ProLaboreForm /></section>
      <section className="card">
        {rows.length === 0 ? <p className="muted">Nenhum pró-labore registrado.</p> : (
          <table>
            <thead><tr><th>Mês</th><th>Valor</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id}><td>{r.month}</td><td>{formatBRL(r.amountCents)}</td></tr>)}</tbody>
          </table>
        )}
      </section>
    </>
  );
}