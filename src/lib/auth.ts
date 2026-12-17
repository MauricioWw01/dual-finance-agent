import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { COOKIE, sessionStillValid, tokenIssuedAt, verifyToken } from "@/lib/session";

/** Usuário logado e ativo, ou null. */
export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  const uid = await verifyToken(token, process.env.SESSION_SECRET);
  if (uid === null) return null;
  const [u] = await getDb()
    .select({ id: users.id, username: users.username, name: users.name, role: users.role, useMode: users.useMode, hasWatermark: sql<boolean>`${users.watermarkData} is not null`, watermarkVersion: users.watermarkVersion, sessionsValidFrom: users.sessionsValidFrom })
    .from(users)
    .where(and(eq(users.id, uid), eq(users.active, true)))
    .limit(1);
  if (!u || !sessionStillValid(tokenIssuedAt(token), u.sessionsValidFrom)) return null;
  const { sessionsValidFrom: _ignored, ...me } = u;
  return me;
});

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) redirect("/logout");
  return u;
}

export async function requireAdmin() {
  const u = await requireUser();
  if (u.role !== "admin") redirect("/");
  return u;
}