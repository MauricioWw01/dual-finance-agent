"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { VIEW_COOKIE } from "@/lib/view";

/** Alterna entre Tudo, PF e PJ (só tem efeito para quem usa as duas contas). */
export async function setView(form: FormData) {
  await requireUser();
  const v = String(form.get("view") ?? "ALL");
  (await cookies()).set(VIEW_COOKIE, v === "PF" || v === "PJ" ? v : "ALL", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
}