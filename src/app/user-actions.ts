"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { COOKIE, SESSION_TTL, createToken } from "@/lib/session";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users, roleValues, type UseMode } from "@/db/schema";
import { requireAdmin, requireUser } from "@/lib/auth";
import { userIdsWithData } from "@/lib/data";
import { MAX_WATERMARK_BYTES, MAX_WATERMARK_LABEL, detectImage } from "@/lib/image";
import { useModeValues } from "@/lib/view";
import { hashPassword, passwordError, verifyPassword } from "@/lib/password";
import { USERNAME_ERROR, USERNAME_RE } from "@/lib/validate";


async function activeAdminCount() {
  const [{ n }] = await getDb().select({ n: sql<number>`count(*)::int` }).from(users).where(and(eq(users.role, "admin"), eq(users.active, true)));
  return n;
}

/** Lê e valida a logomarca enviada. null = nenhum arquivo; string = erro; objeto = imagem válida. */
async function readLogo(form: FormData): Promise<null | string | { data: string; mime: string }> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > MAX_WATERMARK_BYTES) return `Imagem muito grande (máximo ${MAX_WATERMARK_LABEL}).`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = detectImage(bytes);
  if (!mime) return "Formato inválido. Use PNG, JPG ou WebP.";
  return { data: Buffer.from(bytes).toString("base64"), mime };
}

export async function createUser(_: string | null, form: FormData): Promise<string | null> {
  await requireAdmin();
  const username = String(form.get("username") ?? "").trim();
  const name = String(form.get("name") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const role = String(form.get("role") ?? "user");
  if (!USERNAME_RE.test(username)) return USERNAME_ERROR;
  if (!name || name.length > 80) return "Informe o nome.";
  const pwErr = passwordError(password);
  if (pwErr) return pwErr;
  if (!(roleValues as readonly string[]).includes(role)) return "Perfil inválido.";
  const mode = String(form.get("mode") ?? "both");
  if (!(useModeValues as readonly string[]).includes(mode)) return "Modo de uso inválido.";
  const logo = await readLogo(form);
  if (typeof logo === "string") return logo;
  const [exists] = await getDb().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username})`).limit(1);
  if (exists) return "Esse usuário já existe.";
  await getDb().insert(users).values({ username, name, passwordHash: hashPassword(password), role: role as "admin" | "user", useMode: mode as UseMode, ...(logo ? { watermarkData: logo.data, watermarkMime: logo.mime, watermarkVersion: 1 } : {}) });
  revalidatePath("/usuarios");
  return null;
}

export async function resetPassword(_: string | null, form: FormData): Promise<string | null> {
  await requireAdmin();
  const id = Number(form.get("id"));
  const password = String(form.get("password") ?? "");
  if (!Number.isInteger(id)) return "Usuário inválido.";
  const pwErr = passwordError(password);
  if (pwErr) return pwErr;
  await getDb().update(users).set({ passwordHash: hashPassword(password), sessionsValidFrom: new Date() }).where(eq(users.id, id));
  revalidatePath("/usuarios");
  return "ok";
}

export async function toggleActive(form: FormData) {
  const me = await requireAdmin();
  const id = Number(form.get("id"));
  if (!Number.isInteger(id) || id === me.id) return; // não desativa a si mesmo
  const [u] = await getDb().select().from(users).where(eq(users.id, id)).limit(1);
  if (!u) return;
  if (u.active && u.role === "admin" && (await activeAdminCount()) <= 1) return;
  await getDb().update(users).set({ active: !u.active }).where(eq(users.id, id));
  revalidatePath("/usuarios");
}

export async function toggleRole(form: FormData) {
  const me = await requireAdmin();
  const id = Number(form.get("id"));
  if (!Number.isInteger(id) || id === me.id) return;
  const [u] = await getDb().select().from(users).where(eq(users.id, id)).limit(1);
  if (!u) return;
  if (u.role === "admin" && u.active && (await activeAdminCount()) <= 1) return;
  await getDb().update(users).set({ role: u.role === "admin" ? "user" : "admin" }).where(eq(users.id, id));
  revalidatePath("/usuarios");
}

export async function deleteUser(form: FormData) {
  const me = await requireAdmin();
  const id = Number(form.get("id"));
  if (!Number.isInteger(id) || id === me.id) return;
  const [u] = await getDb().select().from(users).where(eq(users.id, id)).limit(1);
  if (!u) return;
  if (u.role === "admin" && u.active && (await activeAdminCount()) <= 1) return;
  if ((await userIdsWithData()).has(id)) return; // com dados financeiros: só desativar
  await getDb().delete(users).where(eq(users.id, id));
  revalidatePath("/usuarios");
}

export async function changeOwnPassword(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireUser();
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const pwErr = passwordError(next);
  if (pwErr) return pwErr;
  if (next !== confirm) return "A confirmação não confere.";
  const [u] = await getDb().select().from(users).where(eq(users.id, me.id)).limit(1);
  if (!u || !verifyPassword(current, u.passwordHash)) return "Senha atual incorreta.";
  await getDb().update(users).set({ passwordHash: hashPassword(next), sessionsValidFrom: new Date() }).where(eq(users.id, me.id));
  // Derruba as outras sessões, mas mantém esta: emite um novo cookie para quem trocou a senha.
  const secret = process.env.SESSION_SECRET;
  if (secret) {
    (await cookies()).set(COOKIE, await createToken(me.id, secret), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_TTL });
  }
  return "ok";
}
/** Marca d'água: o próprio usuário ou um administrador (para configurar o logo de um cliente). */
export async function setWatermark(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireUser();
  const target = Number(form.get("userId")) || me.id;
  if (target !== me.id && me.role !== "admin") return "Sem permissão.";
  const logo = await readLogo(form);
  if (logo === null) return "Selecione uma imagem.";
  if (typeof logo === "string") return logo;
  const rows = await getDb()
    .update(users)
    .set({ watermarkData: logo.data, watermarkMime: logo.mime, watermarkVersion: sql`${users.watermarkVersion} + 1` })
    .where(eq(users.id, target))
    .returning({ id: users.id });
  if (rows.length === 0) return "Usuário não encontrado.";
  revalidatePath("/", "layout");
  return "ok";
}

export async function removeWatermark(form: FormData) {
  const me = await requireUser();
  const target = Number(form.get("userId")) || me.id;
  if (target !== me.id && me.role !== "admin") return;
  await getDb()
    .update(users)
    .set({ watermarkData: null, watermarkMime: null, watermarkVersion: sql`${users.watermarkVersion} + 1` })
    .where(eq(users.id, target));
  revalidatePath("/", "layout");
}
/** O próprio usuário escolhe se controla só o pessoal, só a empresa ou os dois. */
export async function setUseMode(_: string | null, form: FormData): Promise<string | null> {
  const me = await requireUser();
  const mode = String(form.get("mode") ?? "");
  if (!(useModeValues as readonly string[]).includes(mode)) return "Modo de uso inválido.";
  await getDb().update(users).set({ useMode: mode as UseMode }).where(eq(users.id, me.id));
  revalidatePath("/", "layout");
  return "ok";
}