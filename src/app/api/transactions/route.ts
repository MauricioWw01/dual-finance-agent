import { getCurrentUser } from "@/lib/auth";
import { z } from "zod";
import { getDb } from "@/db";
import { transactions, scopeValues, kindValues } from "@/db/schema";
import { categoryId, listTransactions } from "@/lib/data";
import { suggestCategory } from "@/lib/categorize";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "não autenticado" }, { status: 401 });
  const scope = new URL(req.url).searchParams.get("scope");
  const s = scope === "PF" || scope === "PJ" ? scope : undefined;
  return Response.json(await listTransactions({ userId: me.id, scope: s }));
}

const body = z.object({
  scope: z.enum(scopeValues),
  kind: z.enum(kindValues),
  description: z.string().trim().min(1).max(200),
  amountCents: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string().trim().max(60).optional(),
});

export async function POST(req: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "não autenticado" }, { status: 401 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "payload invÃ¡lido" }, { status: 400 });
  const { category, amountCents, ...rest } = parsed.data;
  const name = category || suggestCategory(rest.description, rest.scope, rest.kind);
  const [row] = await getDb()
    .insert(transactions)
    .values({ ...rest, userId: me.id, amountCents, categoryId: await categoryId(name, rest.scope, rest.kind) })
    .returning();
  return Response.json(row, { status: 201 });
}