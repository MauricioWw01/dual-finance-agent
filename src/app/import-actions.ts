"use server";

import { revalidatePath } from "next/cache";
import { and, between, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { transactions, scopeValues, kindValues, type Scope } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { lockedAmong } from "@/lib/lock-data";
import { closedMonthError } from "@/lib/lock";
import { MAX_CENTS, MODE_ERROR, isValidDate, scopeAllowed } from "@/lib/validate";
import { MAX_ROWS, decodeBytes, dupKey, finalCategory, parseStatement, type ImportState, type PreviewState } from "@/lib/csv";
import { suggestCategory } from "@/lib/categorize";
import { categoryId, listCategoryNames } from "@/lib/data";

const MAX_BYTES = 1024 * 1024;

export async function previewImport(_: PreviewState, form: FormData): Promise<PreviewState> {
  const me = await requireUser();
  const scope = String(form.get("scope") ?? "");
  const file = form.get("file");
  if (!(scopeValues as readonly string[]).includes(scope)) return { error: "Escolha a conta (PF ou PJ)." };
  if (!scopeAllowed(me.useMode, scope as Scope)) return { error: MODE_ERROR };
  if (!(file instanceof File) || file.size === 0) return { error: "Selecione um arquivo CSV." };
  if (file.size > MAX_BYTES) return { error: "Arquivo muito grande (máximo 1 MB)." };

  const parsed = parseStatement(decodeBytes(await file.arrayBuffer()));
  if (parsed.error) return { error: parsed.error };
  if (parsed.rows.length === 0) return { error: "Nenhuma transação válida encontrada no arquivo." };
  if (parsed.rows.length > MAX_ROWS) return { error: `Arquivo com mais de ${MAX_ROWS} transações. Divida o extrato em períodos menores.` };

  // Duplicados: lançamentos já existentes (mesma data, tipo, valor e descrição) na mesma conta.
  const dates = parsed.rows.map((r) => r.date).sort();
  const existing = await getDb()
    .select({ date: transactions.date, kind: transactions.kind, amountCents: transactions.amountCents, description: transactions.description })
    .from(transactions)
    .where(and(eq(transactions.userId, me.id), eq(transactions.scope, scope as Scope), between(transactions.date, dates[0], dates[dates.length - 1])));
  const remaining = new Map<string, number>();
  for (const e of existing) remaining.set(dupKey(e), (remaining.get(dupKey(e)) ?? 0) + 1);

  const rows = parsed.rows.map((r) => {
    const k = dupKey(r);
    const left = remaining.get(k) ?? 0;
    if (left > 0) remaining.set(k, left - 1);
    return { ...r, category: suggestCategory(r.description, scope as Scope, r.kind), duplicate: left > 0 };
  });
  return { rows, scope: scope as Scope, skipped: parsed.skipped, fileName: file.name, categories: await listCategoryNames() };
}

const payloadSchema = z
  .array(
    z.object({
      date: z.string().refine(isValidDate),
      description: z.string().trim().min(1).max(200),
      amountCents: z.number().int().positive().max(MAX_CENTS),
      kind: z.enum(kindValues),
      category: z.string().trim().max(60),
    }),
  )
  .max(MAX_ROWS);

export async function confirmImport(_: ImportState, form: FormData): Promise<ImportState> {
  const me = await requireUser();
  const scope = String(form.get("scope") ?? "");
  if (!(scopeValues as readonly string[]).includes(scope)) return { error: "Conta inválida." };
  if (!scopeAllowed(me.useMode, scope as Scope)) return { error: MODE_ERROR };
  let payload: unknown;
  try {
    payload = JSON.parse(String(form.get("payload") ?? "[]"));
  } catch {
    return { error: "Dados inválidos. Envie o arquivo novamente." };
  }
  const parsed = payloadSchema.safeParse(payload);
  if (!parsed.success) return { error: "Dados inválidos. Envie o arquivo novamente." };
  const selected = new Set(form.getAll("sel").map(Number));
  // Categorias editadas na tela de revisão (um campo por linha, na mesma ordem do arquivo).
  const edited = form.getAll("cat").map(String);
  if (edited.length === parsed.data.length && edited.some((e) => e.trim().length > 60)) return { error: "Categoria muito longa (máximo 60 caracteres)." };
  const withCats = parsed.data.map((r, i) => ({ ...r, category: finalCategory(r.category, edited.length === parsed.data.length ? edited[i] : undefined) }));
  const chosen = withCats.filter((_, i) => selected.has(i));
  if (chosen.length === 0) return { error: "Nenhuma transação selecionada." };
  const lockedImp = await lockedAmong(me.id, scope as Scope, chosen.map((r) => r.date));
  if (lockedImp.length) return { error: `${closedMonthError(lockedImp)} Desmarque os lançamentos desses meses para importar o resto.` };

  const catIds = new Map<string, number>();
  const values = [];
  for (const r of chosen) {
    const key = `${r.category}|${r.kind}`;
    if (!catIds.has(key)) catIds.set(key, await categoryId(r.category, scope as Scope, r.kind));
    values.push({ userId: me.id, scope: scope as Scope, kind: r.kind, amountCents: r.amountCents, description: r.description, date: r.date, categoryId: catIds.get(key)! });
  }
  const db = getDb();
  for (let i = 0; i < values.length; i += 500) await db.insert(transactions).values(values.slice(i, i + 500));
  revalidatePath("/", "layout");
  return { imported: values.length };
}