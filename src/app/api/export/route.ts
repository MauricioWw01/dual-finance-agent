import { getCurrentUser } from "@/lib/auth";
import { listTransactions } from "@/lib/data";
import { buildWorkbook } from "@/lib/export";

export const dynamic = "force-dynamic";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "não autenticado" }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const scope = q.get("scope") === "PF" || q.get("scope") === "PJ" ? (q.get("scope") as "PF" | "PJ") : undefined;
  const from = q.get("from") || undefined;
  const to = q.get("to") || undefined;
  if ((from && !DATE.test(from)) || (to && !DATE.test(to))) return Response.json({ error: "data inválida" }, { status: 400 });

  const rows = await listTransactions({ userId: me.id, scope, from, to, limit: 50000 });
  const buf = await buildWorkbook(
    rows.map((r) => ({ date: r.date, scope: r.scope, kind: r.kind, category: r.category, description: r.description, amountCents: r.amountCents })),
  );
  const name = `transacoes-${new Date().toISOString().slice(0, 10)}.xlsx`;
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}