"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { VIEW_COOKIE } from "@/lib/view";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";

/** Guarda a preferência de tema (claro, escuro ou automático) neste navegador. */
export async function setTheme(form: FormData) {
  await requireUser();
  const t = parseTheme(String(form.get("theme") ?? ""));
  const jar = await cookies();
  if (t === "auto") jar.delete(THEME_COOKIE);
  else jar.set(THEME_COOKIE, t, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
}

/** Alterna entre Tudo, PF e PJ (só tem efeito para quem usa as duas contas). */
export async function setView(form: FormData) {
  await requireUser();
  const v = String(form.get("view") ?? "ALL");
  (await cookies()).set(VIEW_COOKIE, v === "PF" || v === "PJ" ? v : "ALL", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
}