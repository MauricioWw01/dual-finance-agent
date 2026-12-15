import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, categories, goals, proLabore, transactions, type Kind, type Scope } from "@/db/schema";

export async function categoryId(name: string, scope: Scope, kind: Kind) {
  const db = getDb();
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.name, name), eq(categories.scope, scope), eq(categories.kind, kind)))
    .limit(1);
  if (row) return row.id;
  const [created] = await db.insert(categories).values({ name, scope, kind }).onConflictDoNothing().returning({ id: categories.id });
  if (created) return created.id;
  const [again] = await db.select({ id: categories.id }).from(categories).where(and(eq(categories.name, name), eq(categories.scope, scope), eq(categories.kind, kind))).limit(1);
  return again.id;
}

export async function listTransactions(opts: { scope?: Scope; limit?: number } = {}) {
  const db = getDb();
  return db
    .select({
      id: transactions.id,
      scope: transactions.scope,
      kind: transactions.kind,
      amountCents: transactions.amountCents,
      description: transactions.description,
      date: transactions.date,
      category: categories.name,
    })
    .from(transactions)
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(opts.scope ? eq(transactions.scope, opts.scope) : undefined)
    .orderBy(desc(transactions.date), desc(transactions.id))
    .limit(opts.limit ?? 100);
}

/** Totais de entradas/saídas por escopo (PF/PJ) e por mês (YYYY-MM). */
export async function summary() {
  const db = getDb();
  const totals = await db
    .select({
      scope: transactions.scope,
      kind: transactions.kind,
      total: sql<number>`coalesce(sum(${transactions.amountCents}), 0)::int`,
    })
    .from(transactions)
    .groupBy(transactions.scope, transactions.kind);
  const monthly = await db
    .select({
      month: sql<string>`to_char(${transactions.date}, 'YYYY-MM')`,
      scope: transactions.scope,
      kind: transactions.kind,
      total: sql<number>`coalesce(sum(${transactions.amountCents}), 0)::int`,
    })
    .from(transactions)
    .groupBy(sql`to_char(${transactions.date}, 'YYYY-MM')`, transactions.scope, transactions.kind)
    .orderBy(desc(sql`to_char(${transactions.date}, 'YYYY-MM')`))
    .limit(24);
  const get = (scope: Scope, kind: Kind) => totals.find((t) => t.scope === scope && t.kind === kind)?.total ?? 0;
  return {
    PF: { in: get("PF", "in"), out: get("PF", "out") },
    PJ: { in: get("PJ", "in"), out: get("PJ", "out") },
    monthly,
  };
}

export const listGoals = () => getDb().select().from(goals).orderBy(desc(goals.id));
export const listProLabore = () => getDb().select().from(proLabore).orderBy(desc(proLabore.month));
export const listAccounts = () => getDb().select().from(accounts).orderBy(accounts.id);