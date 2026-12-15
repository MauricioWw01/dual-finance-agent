import { asc, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { userIdsWithData } from "@/lib/data";
import { CreateUserForm, ResetPasswordForm, WatermarkForm } from "@/components/forms";
import { deleteUser, removeWatermark, toggleActive, toggleRole } from "../user-actions";

export const dynamic = "force-dynamic";

export default async function Usuarios() {
  const me = await requireAdmin();
  const rows = await getDb()
    .select({ id: users.id, username: users.username, name: users.name, role: users.role, active: users.active, hasWm: sql<boolean>`${users.watermarkData} is not null` })
    .from(users)
    .orderBy(asc(users.id));
  const withData = await userIdsWithData();
  return (
    <>
      <h1>Usuários</h1>
      <p className="muted">Cada usuário enxerga apenas os próprios dados financeiros. Usuários que já têm dados só podem ser desativados, não excluídos.</p>
      <section className="card"><h2>Novo usuário</h2><CreateUserForm /></section>
      {rows.map((u) => (
        <section key={u.id} className="card">
          <h2>
            {u.name} <span className="muted">@{u.username}</span>{" "}
            <span className="muted">· {u.role === "admin" ? "Administrador" : "Usuário"} · {u.active ? "Ativo" : "Desativado"}{u.id === me.id ? " · você" : ""}</span>
          </h2>
          <ResetPasswordForm id={u.id} />
          <details style={{ marginTop: ".6rem" }}>
            <summary>Marca d&apos;água do cliente: {u.hasWm ? "personalizada" : "padrão MPilot"}</summary>
            <WatermarkForm userId={u.id} />
            {u.hasWm && <form action={removeWatermark}><input type="hidden" name="userId" value={u.id} /><button className="link">Remover marca personalizada</button></form>}
          </details>
          {u.id !== me.id && (
            <div className="row" style={{ marginTop: ".6rem" }}>
              <form action={toggleActive}><input type="hidden" name="id" value={u.id} /><button>{u.active ? "Desativar" : "Reativar"}</button></form>
              <form action={toggleRole}><input type="hidden" name="id" value={u.id} /><button>{u.role === "admin" ? "Tornar usuário" : "Tornar administrador"}</button></form>
              {!withData.has(u.id) && <form action={deleteUser}><input type="hidden" name="id" value={u.id} /><button className="link">Excluir</button></form>}
            </div>
          )}
        </section>
      ))}
    </>
  );
}