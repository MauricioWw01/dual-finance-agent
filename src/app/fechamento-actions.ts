"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { monthlyClosing } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { currentMonth } from "@/lib/charts";
import { loadFechamento } from "@/lib/fechamento-data";
import { canCloseMonth } from "@/lib/lock";
import { getClosing } from "@/lib/lock-data";
import { companyFeaturesAllowed, isValidMonth } from "@/lib/validate";

const back = (mes: string, aviso?: string): never => redirect(`/fechamento?mes=${mes}&etapa=5${aviso ? `&aviso=${aviso}` : ""}`);

/** Conclui e tranca o mês. Refaz no servidor as mesmas conferências da tela. */
export async function closeMonth(form: FormData) {
  const me = await requireUser();
  const mes = String(form.get("mes") ?? "");
  if (!companyFeaturesAllowed(me.useMode) || !isValidMonth(mes)) redirect("/");
  if (!canCloseMonth(mes, currentMonth())) back(mes, "nao-terminou");
  const existing = await getClosing(me.id, mes);
  if (existing?.status === "CLOSED") back(mes);
  const f = await loadFechamento(me.id, mes);
  if (f.pairs.total > 0) back(mes, "pares");
  const needsAck = f.pend.total > 0 || f.retMes.status === "excedido" || f.retYtd.status === "excedido";
  if (needsAck && form.get("ack") !== "on") back(mes, "ciencia");
  const values = { status: "CLOSED" as const, netProfitCents: Math.round(f.pj.resultCents), distributedCents: Math.round(f.pj.distributionCents), closedAt: new Date(), reopenedAt: null };
  const db = getDb();
  if (existing) await db.update(monthlyClosing).set(values).where(and(eq(monthlyClosing.id, existing.id), eq(monthlyClosing.userId, me.id)));
  else await db.insert(monthlyClosing).values({ userId: me.id, month: mes, ...values }).onConflictDoUpdate({ target: [monthlyClosing.userId, monthlyClosing.month], set: values });
  revalidatePath("/", "layout");
  back(mes, "fechado");
}

/** Reabre o mês: volta a permitir alterar os lançamentos da empresa. O fechamento anterior fica registrado (reopened_at). */
export async function reopenMonth(form: FormData) {
  const me = await requireUser();
  const mes = String(form.get("mes") ?? "");
  if (!companyFeaturesAllowed(me.useMode) || !isValidMonth(mes)) redirect("/");
  await getDb().update(monthlyClosing).set({ status: "OPEN", reopenedAt: new Date() }).where(and(eq(monthlyClosing.userId, me.id), eq(monthlyClosing.month, mes), eq(monthlyClosing.status, "CLOSED")));
  revalidatePath("/", "layout");
  back(mes, "reaberto");
}
