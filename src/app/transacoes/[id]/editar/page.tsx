import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getTransaction, listCategoryNames } from "@/lib/data";
import { EditTransactionForm } from "@/components/forms";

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
      {tx.proLaboreId ? (
        <section className="card">
          <p>Lançamentos de pró-labore são criados em par (saída PJ e entrada PF) e não podem ser editados aqui. Exclua e registre novamente em Pró-labore.</p>
          <p><Link href="/transacoes">Voltar</Link></p>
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