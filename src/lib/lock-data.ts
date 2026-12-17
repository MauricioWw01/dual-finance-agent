import { and, eq, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { monthlyClosing, type Scope } from "@/db/schema";
import { lockedMonthsOf } from "./lock";

export async function closedMonthSet(userId: number): Promise<Set<string>> {
  const rows = await getDb().select({ month: monthlyClosing.month }).from(monthlyClosing).where(and(eq(monthlyClosing.userId, userId), eq(monthlyClosing.status, "CLOSED")));
  return new Set(rows.map((r) => r.month));
}

/** Meses fechados entre as datas. Só os lançamentos da empresa (PJ) e os pares com ela são trancados; a conta pessoal nunca. */
export async function lockedAmong(userId: number, scope: Scope, dates: string[]): Promise<string[]> {
  if (scope !== "PJ" || dates.length === 0) return [];
  return lockedMonthsOf(dates, await closedMonthSet(userId));
}

export async function getClosing(userId: number, month: string) {
  const [row] = await getDb().select().from(monthlyClosing).where(and(eq(monthlyClosing.userId, userId), eq(monthlyClosing.month, month))).limit(1);
  return row ?? null;
}

/** Lucro acumulado disponível: soma de (resultado − retiradas) dos meses fechados até o mês informado. */
export async function closedReserve(userId: number, upToMonth: string): Promise<{ reserveCents: number; months: number }> {
  const [r] = await getDb()
    .select({ reserve: sql<number>`coalesce(sum(${monthlyClosing.netProfitCents} - ${monthlyClosing.distributedCents}), 0)::float8`, n: sql<number>`count(*)::int` })
    .from(monthlyClosing)
    .where(and(eq(monthlyClosing.userId, userId), eq(monthlyClosing.status, "CLOSED"), lte(monthlyClosing.month, upToMonth)));
  return { reserveCents: r.reserve, months: r.n };
}
