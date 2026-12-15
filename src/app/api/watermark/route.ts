import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Marca d'água do usuário logado (a URL leva ?v=<versão>, então o cache pode ser longo e privado). */
export async function GET() {
  const me = await getCurrentUser();
  if (!me) return Response.json({ error: "não autenticado" }, { status: 401 });
  const [row] = await getDb().select({ data: users.watermarkData, mime: users.watermarkMime }).from(users).where(eq(users.id, me.id)).limit(1);
  if (!row?.data || !row.mime) return new Response(null, { status: 404 });
  return new Response(Buffer.from(row.data, "base64"), {
    headers: { "Content-Type": row.mime, "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}