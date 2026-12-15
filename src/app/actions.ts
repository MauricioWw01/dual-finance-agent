"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { goals, proLabore, transactions, scopeValues, kindValues } from "@/db/schema";
import { COOKIE, createToken, safeEqual } from "@/lib/session";
import { parseMoneyToCents, suggestCategory } from "@/lib/categorize";
import { categoryId } from "@/lib/data";

export async function login(_: string | null, form: FormData): Promise<string | null> {
  const pass = String(form.get("password") ?? "");
  const expected = process.env.APP_PASSWORD;
  const secret = process.env.SESSION_SECRET;
  if (!expected || !secret) return "Servidor sem APP_PASSWORD/SESSION_SECRET configurados.";
  if (!safeEqual(pass, expected)) return "Senha incorreta.";
  (await cookies()).set(COOKIE, await createToken(secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}

const txSchema = z.object({
  scope: z.enum(scopeValues),
  kind: z.enum(kindValues),
  description: z.string().trim().min(1).max(200),
  amount: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string().trim().max(60).optional(),
});

export async function addTransaction(_: string | null, form: FormData): Promise<string | null> {
  const parsed = txSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "Dados inválidos. Confira descrição, valor e data.";
  const cents = parseMoneyToCents(parsed.data.amount);
  if (!cents) return "Valor inválido.";
  const { scope, kind, description, date } = parsed.data;
  const catName = parsed.data.category || suggestCategory(description, scope, kind);
  await getDb().insert(transactions).values({
    scope, kind, description, date, amountCents: cents,
    categoryId: await categoryId(catName, scope, kind),
  });
  revalidatePath("/", "layout");
  return null;
}

export async function deleteTransaction(form: FormData) {
  const id = Number(form.get("id"));
  if (Number.isInteger(id)) await getDb().delete(transactions).where(eq(transactions.id, id));
  revalidatePath("/", "layout");
}

/** Pró-labore: saída na PJ + entrada equivalente na PF, vinculadas. */
export async function addProLabore(_: string | null, form: FormData): Promise<string | null> {
  const month = String(form.get("month") ?? "");
  const cents = parseMoneyToCents(String(form.get("amount") ?? ""));
  if (!/^\d{4}-\d{2}$/.test(month) || !cents) return "Informe mês e valor válidos.";
  const db = getDb();
  const [pl] = await db.insert(proLabore).values({ month, amountCents: cents }).returning({ id: proLabore.id });
  const date = `${month}-05`;
  try {
    const [outCat, inCat] = await Promise.all([categoryId("Pró-labore", "PJ", "out"), categoryId("Pró-labore", "PF", "in")]);
    await db.batch([
      db.insert(transactions).values({ scope: "PJ", kind: "out", amountCents: cents, description: `Pró-labore ${month}`, date, categoryId: outCat, proLaboreId: pl.id }),
      db.insert(transactions).values({ scope: "PF", kind: "in", amountCents: cents, description: `Pró-labore ${month}`, date, categoryId: inCat, proLaboreId: pl.id }),
    ]);
  } catch (e) {
    await db.delete(proLabore).where(eq(proLabore.id, pl.id));
    throw e;
  }
  revalidatePath("/", "layout");
  return null;
}

export async function addGoal(_: string | null, form: FormData): Promise<string | null> {
  const name = String(form.get("name") ?? "").trim();
  const scope = String(form.get("scope") ?? "");
  const cents = parseMoneyToCents(String(form.get("target") ?? ""));
  if (!name || !cents || !(scopeValues as readonly string[]).includes(scope)) return "Dados inválidos.";
  await getDb().insert(goals).values({ name, scope: scope as "PF" | "PJ", targetCents: cents });
  revalidatePath("/metas");
  return null;
}

export async function contributeGoal(form: FormData) {
  const id = Number(form.get("id"));
  const cents = parseMoneyToCents(String(form.get("amount") ?? ""));
  if (Number.isInteger(id) && cents) {
    await getDb().update(goals).set({ savedCents: sql`${goals.savedCents} + ${cents}` }).where(eq(goals.id, id));
  }
  revalidatePath("/metas");
}

export async function deleteGoal(form: FormData) {
  const id = Number(form.get("id"));
  if (Number.isInteger(id)) await getDb().delete(goals).where(eq(goals.id, id));
  revalidatePath("/metas");
}