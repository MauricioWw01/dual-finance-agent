import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDistributionKind, getTransaction, listCategoryNames } from "@/lib/data";
import { EditDistributionForm, EditProLaboreForm, EditTransactionForm } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const tx = await getTransaction(me.id, id);
  if (!tx) notFound();
  return (
    <>
      <h1>Editar transação</h1>
      {tx.profitDistributionId ? (
        <section className="card">
          <p className="muted">A retirada de lucro é um par (saída da empresa e entrada pessoal). A alteração de tipo, valor e data vale para os dois lados ao mesmo tempo. Para regularizar uma antecipação no fechamento do ano, troque o tipo para "Distribuição apurada".</p>
          <EditDistributionForm tx={tx} kind={(await getDistributionKind(me.id, tx.profitDistributionId)) ?? "advance"} />
          <p style={{ marginTop: ".8rem" }}><Link href="/transacoes">Cancelar</Link></p>
        </section>
      ) : tx.proLaboreId ? (
        <section className="card">
          <p className="muted">Pró-labore é um par (saída da empresa e entrada pessoal). A alteração de valor e data vale para os dois lados ao mesmo tempo.</p>
          <EditProLaboreForm tx={tx} />
          <p style={{ marginTop: ".8rem" }}><Link href="/transacoes">Cancelar</Link></p>
        </section>
      ) : (
        <section className="card">
          <EditTransactionForm tx={tx} categories={await listCategoryNames()} />
          <p style={{ marginTop: ".8rem" }}><Link href="/transacoes">Cancelar</Link></p>
        </section>
      )}
    </>
  );
}