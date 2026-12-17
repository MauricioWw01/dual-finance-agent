import { getCurrentUser } from "@/lib/auth";
import { lockedAmong } from "@/lib/lock-data";
import { closedMonthError } from "@/lib/lock";
import { z } from "zod";
import { getDb } from "@/db";
import { transactions, scopeValues, kindValues } from "@/db/schema";
import { categoryId, listTransactions } from "@/lib/data";
import { suggestCategory } from "@/lib/categorize";
import { MAX_CENTS, isValidDate, scopeAllowed } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "não autenticado" }, { status: 401 });
  const scope = new URL(req.url).searchParams.get("scope");
  const s = me.useMode === "pf" ? "PF" : me.useMode === "pj" ? "PJ" : scope === "PF" || scope === "PJ" ? scope : undefined; // quem usa uma conta só nunca lista a outra
  return Response.json(await listTransactions({ userId: me.id, scope: s }));
}

const body = z.object({
  scope: z.enum(scopeValues),
  kind: z.enum(kindValues),
  description: z.string().trim().min(1).max(200),
  amountCents: z.number().int().positive().max(MAX_CENTS),
  date: z.string().refine(isValidDate),
  category: z.string().trim().max(60).optional(),
});

export async function POST(req: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "não autenticado" }, { status: 401 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "payload inválido" }, { status: 400 });
  if (!scopeAllowed(me.useMode, parsed.data.scope)) return Response.json({ error: "modo de uso não inclui essa conta" }, { status: 403 });
  const lockedApi = await lockedAmong(me.id, parsed.data.scope, [parsed.data.date]);
  if (lockedApi.length) return Response.json({ error: closedMonthError(lockedApi) }, { status: 423 });
  const { category, amountCents, ...rest } = parsed.data;
  const name = category || suggestCategory(rest.description, rest.scope, rest.kind);
  const [row] = await getDb()
    .insert(transactions)
    .values({ ...rest, userId: me.id, amountCents, categoryId: await categoryId(name, rest.scope, rest.kind) })
    .returning();
  return Response.json(row, { status: 201 });
}