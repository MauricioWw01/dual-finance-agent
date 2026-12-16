"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { budgets, scopeValues } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { parseMoneyToCents } from "@/lib/categorize";
import { categoryId } from "@/lib/data";
import { MAX_MONEY_LABEL, MODE_ERROR, scopeAllowed } from "@/lib/validate";

const schema = z.object({ scope: z.enum(scopeValues), category: z.string().trim().min(1).max(60), limit: z.string() });

/** Cria ou atualiza o limite mensal de uma categoria de despesa. */
export async function saveBudget(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireUser();
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "Informe conta, categoria e limite.";
  if (!scopeAllowed(me.useMode, parsed.data.scope)) return MODE_ERROR;
  const cents = parseMoneyToCents(parsed.data.limit);
  if (!cents) return `Limite inválido (use até ${MAX_MONEY_LABEL}).`;
  const catId = await categoryId(parsed.data.category, parsed.data.scope, "out");
  await getDb()
    .insert(budgets)
    .values({ userId: me.id, scope: parsed.data.scope, categoryId: catId, limitCents: cents })
    .onConflictDoUpdate({ target: [budgets.userId, budgets.scope, budgets.categoryId], set: { limitCents: cents } });
  revalidatePath("/", "layout");
  return "ok";
}

export async function deleteBudget(form: FormData) {
  const me = await requireUser();
  const id = Number(form.get("id"));
  if (Number.isInteger(id)) await getDb().delete(budgets).where(and(eq(budgets.id, id), eq(budgets.userId, me.id)));
  revalidatePath("/", "layout");
}