import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { COOKIE, verifyToken } from "@/lib/session";

/** Usuário logado e ativo, ou null. */
export const getCurrentUser = cache(async () => {
  const uid = await verifyToken((await cookies()).get(COOKIE)?.value, process.env.SESSION_SECRET);
  if (uid === null) return null;
  const [u] = await getDb()
    .select({ id: users.id, username: users.username, name: users.name, role: users.role, useMode: users.useMode, hasWatermark: sql<boolean>`${users.watermarkData} is not null`, watermarkVersion: users.watermarkVersion })
    .from(users)
    .where(and(eq(users.id, uid), eq(users.active, true)))
    .limit(1);
  return u ?? null;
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