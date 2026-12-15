import { cookies } from "next/headers";
import type { UseMode } from "@/db/schema";
import { VIEW_COOKIE, resolveView } from "./view";

/** Conta em visualização do usuário logado (null = as duas). */
export async function getView(mode: UseMode) {
  return resolveView(mode, (await cookies()).get(VIEW_COOKIE)?.value);
}