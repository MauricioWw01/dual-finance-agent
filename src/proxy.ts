import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, verifyToken } from "@/lib/session";

// Protege todas as rotas, exceto login, logout, health e estáticos.
export async function proxy(req: NextRequest) {
  const uid = await verifyToken(req.cookies.get(COOKIE)?.value, process.env.SESSION_SECRET);
  if (uid !== null) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "não autenticado" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  matcher: ["/((?!login|logout|api/health|brand/|icon|apple-icon|favicon.ico|_next/static|_next/image).*)"],
};