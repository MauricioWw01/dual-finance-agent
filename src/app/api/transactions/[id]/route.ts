import { getCurrentUser } from "@/lib/auth";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { transactions } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function DELETE(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "não autenticado" }, { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return Response.json({ error: "id inválido" }, { status: 400 });
  const rows = await getDb().delete(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, me.id))).returning({ id: transactions.id });
  return rows.length ? Response.json({ deleted: id }) : Response.json({ error: "não encontrado" }, { status: 404 });
}