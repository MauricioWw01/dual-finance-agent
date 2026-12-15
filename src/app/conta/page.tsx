import { requireUser } from "@/lib/auth";
import { ChangeOwnPasswordForm } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function Conta() {
  const me = await requireUser();
  return (
    <>
      <h1>Minha conta</h1>
      <p className="muted">{me.name} (@{me.username})</p>
      <section className="card"><h2>Alterar senha</h2><ChangeOwnPasswordForm /></section>
    </>
  );
}