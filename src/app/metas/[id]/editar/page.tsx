import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getGoal } from "@/lib/data";
import { EditGoalForm } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function EditarMeta({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const goal = await getGoal(me.id, id);
  if (!goal) notFound();
  return (
    <>
      <h1>Editar meta</h1>
      <section className="card">
        <p className="muted">Corrija o nome, o alvo ou o valor guardado (use para retirar ou ajustar um aporte).</p>
        <EditGoalForm goal={goal} />
        <p style={{ marginTop: ".8rem" }}><Link href="/metas">Cancelar</Link></p>
      </section>
    </>
  );
}
