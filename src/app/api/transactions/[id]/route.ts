import { getCurrentUser } from "@/lib/auth";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { transactions } from "@/db/schema";
import { lockedAmong } from "@/lib/lock-data";
import { closedMonthError } from "@/lib/lock";

export const dynamic = "force-dynamic";

export async function DELETE(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "não autenticado" }, { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return Response.json({ error: "id inválido" }, { status: 400 });
  const [tx] = await getDb().select({ scope: transactions.scope, date: transactions.date, pl: transactions.proLaboreId, pd: transactions.profitDistributionId }).from(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, me.id))).limit(1);
  if (!tx) return Response.json({ error: "não encontrado" }, { status: 404 });
  if (tx.pl !== null || tx.pd !== null) return Response.json({ error: "pró-labore e retiradas de lucro são pares: exclua pela tela de Transações" }, { status: 409 });
  const lockedDel = await lockedAmong(me.id, tx.scope, [tx.date]);
  if (lockedDel.length) return Response.json({ error: closedMonthError(lockedDel) }, { status: 423 });
  const rows = await getDb().delete(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, me.id))).returning({ id: transactions.id });
  return rows.length ? Response.json({ deleted: id }) : Response.json({ error: "não encontrado" }, { status: 404 });
}