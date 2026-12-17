import { and, asc, desc, eq, gte, ilike, lte, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, budgets, categories, goals, monthlyClosing, proLabore, profitDistribution, transactions, type Kind, type Scope } from "@/db/schema";
import { PAGE_SIZE, type TxFilters } from "@/lib/filters";

export async function categoryId(name: string, scope: Scope, kind: Kind) {
  const db = getDb();
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(sql`lower(${categories.name}) = lower(${name})`, eq(categories.scope, scope), eq(categories.kind, kind)))
    .limit(1);
  if (row) return row.id;
  const [created] = await db.insert(categories).values({ name, scope, kind }).onConflictDoNothing().returning({ id: categories.id });
  if (created) return created.id;
  const [again] = await db.select({ id: categories.id }).from(categories).where(and(sql`lower(${categories.name}) = lower(${name})`, eq(categories.scope, scope), eq(categories.kind, kind))).limit(1);
  return again.id;
}

type ListOpts = Omit<TxFilters, "page"> & { userId: number; limit?: number; offset?: number };

function conditions(o: Omit<TxFilters, "page"> & { userId: number }): SQL | undefined {
  const escaped = o.q?.replace(/[\\%_]/g, (c) => `\\${c}`);
  return and(
    eq(transactions.userId, o.userId),
    o.scope ? eq(transactions.scope, o.scope) : undefined,
    o.kind ? eq(transactions.kind, o.kind) : undefined,
    o.category ? eq(categories.name, o.category) : undefined,
    escaped ? ilike(transactions.description, `%${escaped}%`) : undefined,
    o.from ? gte(transactions.date, o.from) : undefined,
    o.to ? lte(transactions.date, o.to) : undefined,
  );
}

export async function listTransactions(opts: ListOpts) {
  return getDb()
    .select({
      id: transactions.id,
      scope: transactions.scope,
      kind: transactions.kind,
      amountCents: transactions.amountCents,
      description: transactions.description,
      date: transactions.date,
      category: categories.name,
      proLaboreId: transactions.proLaboreId,
      profitDistributionId: transactions.profitDistributionId,
    })
    .from(transactions)
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(conditions(opts))
    .orderBy(desc(transactions.date), desc(transactions.id))
    .limit(opts.limit ?? PAGE_SIZE)
    .offset(opts.offset ?? 0);
}

/** Quantidade e totais (entradas/saídas) do conjunto filtrado, independentemente da página. */
export async function filteredTotals(opts: Omit<TxFilters, "page"> & { userId: number }) {
  const [r] = await getDb()
    .select({
      count: sql<number>`count(*)::int`,
      in: sql<number>`coalesce(sum(case when ${transactions.kind} = 'in' then ${transactions.amountCents} end), 0)::float8`,
      out: sql<number>`coalesce(sum(case when ${transactions.kind} = 'out' then ${transactions.amountCents} end), 0)::float8`,
    })
    .from(transactions)
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(conditions(opts));
  return r;
}

export async function listCategoryNames() {
  const rows = await getDb().selectDistinct({ name: categories.name }).from(categories).orderBy(asc(categories.name));
  return rows.map((r) => r.name);
}

export async function getTransaction(userId: number, id: number) {
  const [row] = await getDb()
    .select({
      id: transactions.id,
      scope: transactions.scope,
      kind: transactions.kind,
      amountCents: transactions.amountCents,
      description: transactions.description,
      date: transactions.date,
      category: categories.name,
      proLaboreId: transactions.proLaboreId,
      profitDistributionId: transactions.profitDistributionId,
    })
    .from(transactions)
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(eq(transactions.userId, userId), eq(transactions.id, id)))
    .limit(1);
  return row ?? null;
}

/** Totais de entradas/saídas por escopo (PF/PJ) e por mês (YYYY-MM). */
export async function summary(userId: number) {
  const db = getDb();
  const totals = await db
    .select({
      scope: transactions.scope,
      kind: transactions.kind,
      total: sql<number>`coalesce(sum(${transactions.amountCents}), 0)::float8`,
    })
    .from(transactions)
    .where(eq(transactions.userId, userId))
    .groupBy(transactions.scope, transactions.kind);
  const monthly = await db
    .select({
      month: sql<string>`to_char(${transactions.date}, 'YYYY-MM')`,
      scope: transactions.scope,
      kind: transactions.kind,
      total: sql<number>`coalesce(sum(${transactions.amountCents}), 0)::float8`,
    })
    .from(transactions)
    .where(eq(transactions.userId, userId))
    .groupBy(sql`to_char(${transactions.date}, 'YYYY-MM')`, transactions.scope, transactions.kind)
    .orderBy(desc(sql`to_char(${transactions.date}, 'YYYY-MM')`))
    .limit(48);
  const get = (scope: Scope, kind: Kind) => totals.find((t) => t.scope === scope && t.kind === kind)?.total ?? 0;
  return {
    PF: { in: get("PF", "in"), out: get("PF", "out") },
    PJ: { in: get("PJ", "in"), out: get("PJ", "out") },
    monthly,
  };
}

export const listGoals = (userId: number) => getDb().select().from(goals).where(eq(goals.userId, userId)).orderBy(desc(goals.id));
export async function getGoal(userId: number, id: number) {
  const [row] = await getDb().select().from(goals).where(and(eq(goals.userId, userId), eq(goals.id, id))).limit(1);
  return row ?? null;
}
export const listProLabore =(userId: number) => getDb().select().from(proLabore).where(eq(proLabore.userId, userId)).orderBy(desc(proLabore.month));
export const listDistributions = (userId: number) => getDb().select().from(profitDistribution).where(eq(profitDistribution.userId, userId)).orderBy(desc(profitDistribution.date), desc(profitDistribution.id));

export async function getDistributionKind(userId: number, id: number) {
  const [row] = await getDb().select({ kind: profitDistribution.kind }).from(profitDistribution).where(and(eq(profitDistribution.userId, userId), eq(profitDistribution.id, id))).limit(1);
  return row?.kind ?? null;
}

/** Resultado da PJ no ano (entradas menos saídas, sem contar as retiradas de lucro) e o total retirado no ano. */
export async function distributionYear(userId: number, year: number) {
  const db = getDb();
  const from = `${year}-01-01`, to = `${year}-12-31`;
  const [[pj], [dist]] = await Promise.all([
    db.select({
      in: sql<number>`coalesce(sum(case when ${transactions.kind} = 'in' then ${transactions.amountCents} else 0 end), 0)::float8`,
      out: sql<number>`coalesce(sum(case when ${transactions.kind} = 'out' and ${transactions.profitDistributionId} is null then ${transactions.amountCents} else 0 end), 0)::float8`,
    }).from(transactions).where(and(eq(transactions.userId, userId), eq(transactions.scope, 'PJ'), gte(transactions.date, from), lte(transactions.date, to))),
    db.select({
      advance: sql<number>`coalesce(sum(case when ${profitDistribution.kind} = 'advance' then ${profitDistribution.amountCents} else 0 end), 0)::float8`,
      regular: sql<number>`coalesce(sum(case when ${profitDistribution.kind} = 'regular' then ${profitDistribution.amountCents} else 0 end), 0)::float8`,
    }).from(profitDistribution).where(and(eq(profitDistribution.userId, userId), gte(profitDistribution.date, from), lte(profitDistribution.date, to))),
  ]);
  return { resultCents: pj.in - pj.out, advanceCents: dist.advance, regularCents: dist.regular, takenCents: dist.advance + dist.regular };
}
export const listAccounts = () => getDb().select().from(accounts).orderBy(accounts.id);

/** Ids de usuários que possuem dados financeiros (não podem ser excluídos, só desativados). */
export async function userIdsWithData(): Promise<Set<number>> {
  const db = getDb();
  const [t, g, p, b, d, c] = await Promise.all([
    db.selectDistinct({ id: transactions.userId }).from(transactions),
    db.selectDistinct({ id: goals.userId }).from(goals),
    db.selectDistinct({ id: proLabore.userId }).from(proLabore),
    db.selectDistinct({ id: budgets.userId }).from(budgets),
    db.selectDistinct({ id: profitDistribution.userId }).from(profitDistribution),
    db.selectDistinct({ id: monthlyClosing.userId }).from(monthlyClosing),
  ]);
  return new Set([...t, ...g, ...p, ...b, ...d, ...c].map((r) => r.id));
}
/** Despesas (saídas) por categoria em um mês (YYYY-MM), opcionalmente de uma conta. */
export async function expensesByCategory(userId: number, month: string, scope?: Scope) {
  const rows = await getDb()
    .select({
      name: sql<string>`coalesce(${categories.name}, 'Sem categoria')`,
      total: sql<number>`coalesce(sum(${transactions.amountCents}), 0)::float8`,
    })
    .from(transactions)
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(and(eq(transactions.userId, userId), eq(transactions.kind, "out"), sql`to_char(${transactions.date}, 'YYYY-MM') = ${month}`, scope ? eq(transactions.scope, scope) : undefined))
    .groupBy(sql`coalesce(${categories.name}, 'Sem categoria')`)
    .orderBy(desc(sql`sum(${transactions.amountCents})`));
  return rows;
}
/** Nomes de categorias de despesa (para sugerir ao criar um orçamento). */
export async function listExpenseCategoryNames() {
  const rows = await getDb().selectDistinct({ name: categories.name }).from(categories).where(eq(categories.kind, "out")).orderBy(asc(categories.name));
  return rows.map((r) => r.name);
}

/** Orçamentos do usuário com o gasto do mês (YYYY-MM) em cada categoria. */
export async function budgetStatus(userId: number, month: string) {
  const db = getDb();
  const rows = await db
    .select({ id: budgets.id, scope: budgets.scope, categoryId: budgets.categoryId, category: categories.name, limitCents: budgets.limitCents })
    .from(budgets)
    .innerJoin(categories, eq(categories.id, budgets.categoryId))
    .where(eq(budgets.userId, userId))
    .orderBy(asc(budgets.scope), asc(categories.name));
  if (rows.length === 0) return [];
  const spent = await db
    .select({ scope: transactions.scope, categoryId: transactions.categoryId, total: sql<number>`coalesce(sum(${transactions.amountCents}), 0)::float8` })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.kind, "out"), sql`to_char(${transactions.date}, 'YYYY-MM') = ${month}`))
    .groupBy(transactions.scope, transactions.categoryId);
  return rows.map((r) => ({ ...r, spentCents: spent.find((s) => s.scope === r.scope && s.categoryId === r.categoryId)?.total ?? 0 }));
}