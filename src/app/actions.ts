"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { goals, proLabore, profitDistribution, transactions, users, scopeValues, kindValues } from "@/db/schema";
import { COOKIE, createToken, safeEqual } from "@/lib/session";
import { parseMoneyAllowZero, parseMoneyToCents, suggestCategory } from "@/lib/categorize";
import { categoryId } from "@/lib/data";
import { hashPassword, verifyPassword } from "@/lib/password";
import { requireUser } from "@/lib/auth";
import { lockedAmong } from "@/lib/lock-data";
import { closedMonthError } from "@/lib/lock";
import { clearLoginFailures, lockedMinutes, recordLoginFailure } from "@/lib/login-throttle";
import { lockMessage, loginKeys } from "@/lib/throttle";
import { MAX_CENTS, MAX_MONEY_LABEL, MODE_ERROR, companyFeaturesAllowed, duplicateProLaboreError, isUniqueViolation, isValidDate, isValidMonth, normalizeLoginUsername, scopeAllowed } from "@/lib/validate";
import { DISTRIBUTION_CATEGORY, DISTRIBUTION_LABEL } from "@/lib/distribuicao";

export async function login(_: string | null, form: FormData): Promise<string | null> {
  const username = normalizeLoginUsername(String(form.get("username") ?? ""));
  const pass = String(form.get("password") ?? "");
  const secret = process.env.SESSION_SECRET;
  if (!secret) return "Servidor sem SESSION_SECRET configurado.";
  const db = getDb();
  let userId: number | null = null;

  // Limite de tentativas: por usuário digitado (existindo ou não) e por IP.
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "desconhecido";
  const keys = loginKeys(username, ip);
  const wait = await lockedMinutes(keys);
  if (wait > 0) return lockMessage(wait);
  const fail = async () => {
    const locked = await recordLoginFailure(keys);
    return locked > 0 ? lockMessage(locked) : "Usuário ou senha incorretos.";
  };

  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(users);
  if (n === 0) {
    // Primeiro acesso: a senha inicial (APP_PASSWORD) cria o administrador com o usuário informado.
    const initial = process.env.APP_PASSWORD;
    if (!initial || !username || !safeEqual(pass, initial)) return fail();
    const [u] = await db.insert(users).values({ username, name: username, passwordHash: hashPassword(pass), role: "admin" }).returning({ id: users.id });
    userId = u.id;
  } else {
    const [u] = await db.select().from(users).where(sql`lower(${users.username}) = lower(${username})`).limit(1);
    // Executa a verificação mesmo sem usuário, para não revelar quais usuários existem pelo tempo de resposta.
    const ok = verifyPassword(pass, u?.passwordHash ?? DUMMY_HASH);
    if (!u || !ok || !u.active) return fail();
    userId = u.id;
  }
  if (keys[0].key.startsWith("u:")) await clearLoginFailures(keys[0].key);

  (await cookies()).set(COOKIE, await createToken(userId, secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  redirect("/");
}

const DUMMY_HASH = hashPassword("dummy-password-for-timing");

export async function logout() {
  // Apaga o cookie aqui mesmo e vai direto ao login; redirecionar para a rota /logout dentro de uma server action quebrava no navegador.
  (await cookies()).delete(COOKIE);
  redirect("/login");
}
const txSchema = z.object({
  scope: z.enum(scopeValues),
  kind: z.enum(kindValues),
  description: z.string().trim().min(1).max(200),
  amount: z.string(),
  date: z.string().refine(isValidDate),
  category: z.string().trim().max(60).optional(),
});

export async function addTransaction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireUser();
  const parsed = txSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "Dados inválidos. Confira descrição, valor e data.";
  const cents = parseMoneyToCents(parsed.data.amount);
  if (!cents) return `Valor inválido (use até ${MAX_MONEY_LABEL}).`;
  const { scope, kind, description, date } = parsed.data;
  if (!scopeAllowed(me.useMode, scope)) return MODE_ERROR;
  const lockedAdd = await lockedAmong(me.id, scope, [date]);
  if (lockedAdd.length) return closedMonthError(lockedAdd);
  const catName = parsed.data.category || suggestCategory(description, scope, kind);
  await getDb().insert(transactions).values({
    userId: me.id, scope, kind, description, date, amountCents: cents,
    categoryId: await categoryId(catName, scope, kind),
  });
  revalidatePath("/", "layout");
  return null;
}

const editSchema = txSchema.extend({ id: z.coerce.number().int().positive() });

export async function updateTransaction(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireUser();
  const parsed = editSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "Dados inválidos. Confira descrição, valor e data.";
  const cents = parseMoneyToCents(parsed.data.amount);
  if (!cents) return `Valor inválido (use até ${MAX_MONEY_LABEL}).`;
  const { id, scope, kind, description, date } = parsed.data;
  if (!scopeAllowed(me.useMode, scope)) return MODE_ERROR;
  const [cur] = await getDb().select({ scope: transactions.scope, date: transactions.date }).from(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, me.id))).limit(1);
  const lockedUp = [...new Set([...(cur ? await lockedAmong(me.id, cur.scope, [cur.date]) : []), ...(await lockedAmong(me.id, scope, [date]))])].sort();
  if (lockedUp.length) return closedMonthError(lockedUp);
  const catName = parsed.data.category || suggestCategory(description, scope, kind);
  // Lançamentos de pró-labore (ligados à PJ/PF) não são editáveis aqui, para não desalinhar o par.
  const rows = await getDb()
    .update(transactions)
    .set({ scope, kind, description, date, amountCents: cents, categoryId: await categoryId(catName, scope, kind) })
    .where(and(eq(transactions.id, id), eq(transactions.userId, me.id), isNull(transactions.proLaboreId), isNull(transactions.profitDistributionId)))
    .returning({ id: transactions.id });
  if (rows.length === 0) return "Transação não encontrada ou não editável (pró-labore ou distribuição de lucro).";
  revalidatePath("/", "layout");
  redirect("/transacoes");
}

export async function deleteTransaction(form: FormData) {
  const me = await requireUser();
  const id = Number(form.get("id"));
  if (!Number.isInteger(id)) return;
  const db = getDb();
  const [tx] = await db.select({ pl: transactions.proLaboreId, pd: transactions.profitDistributionId, scope: transactions.scope, date: transactions.date }).from(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, me.id))).limit(1);
  if (!tx) return;
  const isPair = tx.pl !== null || tx.pd !== null; // os pares sempre têm um lado na empresa
  if ((await lockedAmong(me.id, isPair ? "PJ" : tx.scope, [tx.date])).length) redirect(`/transacoes?aviso=mes-fechado&mes=${tx.date.slice(0, 7)}`);
  if (tx.pd) {
    // Distribuição de lucro também é um par (saída PJ + entrada PF): excluir um lado exclui o par e o registro.
    await db.batch([
      db.delete(transactions).where(and(eq(transactions.profitDistributionId, tx.pd), eq(transactions.userId, me.id))),
      db.delete(profitDistribution).where(and(eq(profitDistribution.id, tx.pd), eq(profitDistribution.userId, me.id))),
    ]);
  } else if (tx.pl) {
    // Pró-labore é um par (saída PJ + entrada PF): excluir um lado exclui o par e o registro do pró-labore.
    await db.batch([
      db.delete(transactions).where(and(eq(transactions.proLaboreId, tx.pl), eq(transactions.userId, me.id))),
      db.delete(proLabore).where(and(eq(proLabore.id, tx.pl), eq(proLabore.userId, me.id))),
    ]);
  } else {
    await db.delete(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, me.id)));
  }
  revalidatePath("/", "layout");
}

/** Edita um pró-labore (valor e data): atualiza os dois lados do par e o registro do pró-labore. */
export async function updateProLabore(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireUser();
  const id = Number(form.get("id"));
  const cents = parseMoneyToCents(String(form.get("amount") ?? ""));
  const date = String(form.get("date") ?? "");
  if (!Number.isInteger(id) || !cents || !isValidDate(date)) return "Informe valor e data válidos.";
  const db = getDb();
  const [tx] = await db.select({ pl: transactions.proLaboreId, date: transactions.date }).from(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, me.id))).limit(1);
  if (!tx?.pl) return "Pró-labore não encontrado.";
  const lockedPl = await lockedAmong(me.id, "PJ", [tx.date, date]);
  if (lockedPl.length) return closedMonthError(lockedPl);
  const month = date.slice(0, 7);
  const [dup] = await db.select({ id: proLabore.id }).from(proLabore).where(and(eq(proLabore.userId, me.id), eq(proLabore.month, month), ne(proLabore.id, tx.pl))).limit(1);
  if (dup) return duplicateProLaboreError(month);
  try {
   await db.batch([
    db.update(proLabore).set({ month, amountCents: cents }).where(and(eq(proLabore.id, tx.pl), eq(proLabore.userId, me.id))),
    db.update(transactions).set({ amountCents: cents, date, description: `Pró-labore ${month}` }).where(and(eq(transactions.proLaboreId, tx.pl), eq(transactions.userId, me.id))),
   ]);
  } catch (e) {
    if (isUniqueViolation(e)) return duplicateProLaboreError(month);
    throw e;
  }
  revalidatePath("/", "layout");
  redirect("/transacoes");
}

/** Pró-labore: saída na PJ + entrada equivalente na PF, vinculadas. */
export async function addProLabore(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireUser();
  if (!companyFeaturesAllowed(me.useMode)) return MODE_ERROR;
  const month = String(form.get("month") ?? "");
  const cents = parseMoneyToCents(String(form.get("amount") ?? ""));
  if (!isValidMonth(month) || !cents) return "Informe mês e valor válidos.";
  const lockedNew = await lockedAmong(me.id, "PJ", [`${month}-05`]);
  if (lockedNew.length) return closedMonthError(lockedNew);
  const db = getDb();
  const [exists] = await db.select({ id: proLabore.id }).from(proLabore).where(and(eq(proLabore.userId, me.id), eq(proLabore.month, month))).limit(1);
  if (exists) return duplicateProLaboreError(month);
  let pl: { id: number };
  try {
    [pl] = await db.insert(proLabore).values({ userId: me.id, month, amountCents: cents }).returning({ id: proLabore.id });
  } catch (e) {
    if (isUniqueViolation(e)) return duplicateProLaboreError(month); // duas requisições ao mesmo tempo
    throw e;
  }
  const date = `${month}-05`;
  try {
    const [outCat, inCat] = await Promise.all([categoryId("Pró-labore", "PJ", "out"), categoryId("Pró-labore", "PF", "in")]);
    await db.batch([
      db.insert(transactions).values({ scope: "PJ", kind: "out", userId: me.id, amountCents: cents, description: `Pró-labore ${month}`, date, categoryId: outCat, proLaboreId: pl.id }),
      db.insert(transactions).values({ scope: "PF", kind: "in", userId: me.id, amountCents: cents, description: `Pró-labore ${month}`, date, categoryId: inCat, proLaboreId: pl.id }),
    ]);
  } catch (e) {
    await db.delete(proLabore).where(eq(proLabore.id, pl.id));
    throw e;
  }
  revalidatePath("/", "layout");
  return null;
}

const distSchema = z.object({ kind: z.enum(["advance", "regular"]), date: z.string().refine(isValidDate) });

/** Retirada de lucro: saída na PJ + entrada equivalente na PF, vinculadas (antecipação ou distribuição apurada). */
export async function addDistribution(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireUser();
  if (!companyFeaturesAllowed(me.useMode)) return MODE_ERROR;
  const parsed = distSchema.safeParse({ kind: form.get("kind"), date: form.get("date") });
  const cents = parseMoneyToCents(String(form.get("amount") ?? ""));
  if (!parsed.success || !cents) return "Informe tipo, valor e data válidos.";
  const { kind, date } = parsed.data;
  const lockedD = await lockedAmong(me.id, "PJ", [date]);
  if (lockedD.length) return closedMonthError(lockedD);
  const db = getDb();
  const [pd] = await db.insert(profitDistribution).values({ userId: me.id, kind, amountCents: cents, date }).returning({ id: profitDistribution.id });
  const description = `${DISTRIBUTION_CATEGORY} (${DISTRIBUTION_LABEL[kind].toLowerCase()})`;
  try {
    const [outCat, inCat] = await Promise.all([categoryId(DISTRIBUTION_CATEGORY, "PJ", "out"), categoryId(DISTRIBUTION_CATEGORY, "PF", "in")]);
    await db.batch([
      db.insert(transactions).values({ scope: "PJ", kind: "out", userId: me.id, amountCents: cents, description, date, categoryId: outCat, profitDistributionId: pd.id }),
      db.insert(transactions).values({ scope: "PF", kind: "in", userId: me.id, amountCents: cents, description, date, categoryId: inCat, profitDistributionId: pd.id }),
    ]);
  } catch (e) {
    await db.delete(profitDistribution).where(eq(profitDistribution.id, pd.id));
    throw e;
  }
  revalidatePath("/", "layout");
  return null;
}

/** Edita uma retirada de lucro (tipo, valor e data): atualiza os dois lados do par e o registro. */
export async function updateDistribution(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireUser();
  const id = Number(form.get("id"));
  const parsed = distSchema.safeParse({ kind: form.get("kind"), date: form.get("date") });
  const cents = parseMoneyToCents(String(form.get("amount") ?? ""));
  if (!Number.isInteger(id) || !parsed.success || !cents) return "Informe tipo, valor e data válidos.";
  const { kind, date } = parsed.data;
  const db = getDb();
  const [tx] = await db.select({ pd: transactions.profitDistributionId, date: transactions.date }).from(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, me.id))).limit(1);
  if (!tx?.pd) return "Distribuição de lucro não encontrada.";
  const lockedUd = await lockedAmong(me.id, "PJ", [tx.date, date]);
  if (lockedUd.length) return closedMonthError(lockedUd);
  await db.batch([
    db.update(profitDistribution).set({ kind, amountCents: cents, date }).where(and(eq(profitDistribution.id, tx.pd), eq(profitDistribution.userId, me.id))),
    db.update(transactions).set({ amountCents: cents, date, description: `${DISTRIBUTION_CATEGORY} (${DISTRIBUTION_LABEL[kind].toLowerCase()})` }).where(and(eq(transactions.profitDistributionId, tx.pd), eq(transactions.userId, me.id))),
  ]);
  revalidatePath("/", "layout");
  redirect("/transacoes");
}

export async function addGoal(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireUser();
  const name = String(form.get("name") ?? "").trim();
  const scope = String(form.get("scope") ?? "");
  const cents = parseMoneyToCents(String(form.get("target") ?? ""));
  if (!name || !cents || !(scopeValues as readonly string[]).includes(scope)) return "Dados inválidos.";
  if (!scopeAllowed(me.useMode, scope as "PF" | "PJ")) return MODE_ERROR;
  await getDb().insert(goals).values({ userId: me.id, name, scope: scope as "PF" | "PJ", targetCents: cents });
  revalidatePath("/metas");
  return null;
}

export async function contributeGoal(form: FormData) {
  const me = await requireUser();
  const id = Number(form.get("id"));
  const cents = parseMoneyToCents(String(form.get("amount") ?? ""));
  if (Number.isInteger(id) && cents) {
    await getDb().update(goals).set({ savedCents: sql`least(${goals.savedCents}::bigint + ${cents}, ${MAX_CENTS})::int` }).where(and(eq(goals.id, id), eq(goals.userId, me.id)));
  }
  revalidatePath("/metas");
}

/** Edita uma meta: nome, alvo e valor guardado (permite corrigir ou retirar aportes). */
export async function updateGoal(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireUser();
  const id = Number(form.get("id"));
  const name = String(form.get("name") ?? "").trim();
  const target = parseMoneyToCents(String(form.get("target") ?? ""));
  const saved = parseMoneyAllowZero(String(form.get("saved") ?? ""));
  if (!Number.isInteger(id) || !name || name.length > 80 || !target || saved === null) return "Dados inválidos. Confira nome, alvo e valor guardado.";
  const rows = await getDb().update(goals).set({ name, targetCents: target, savedCents: saved }).where(and(eq(goals.id, id), eq(goals.userId, me.id))).returning({ id: goals.id });
  if (rows.length === 0) return "Meta não encontrada.";
  revalidatePath("/metas");
  redirect("/metas");
}

export async function deleteGoal(form: FormData) {
  const me = await requireUser();
  const id = Number(form.get("id"));
  if (Number.isInteger(id)) await getDb().delete(goals).where(and(eq(goals.id, id), eq(goals.userId, me.id)));
  revalidatePath("/metas");
}