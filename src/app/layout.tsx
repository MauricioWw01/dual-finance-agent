import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { COOKIE, verifyToken } from "@/lib/session";
import { logout } from "./actions";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dual Finance Agent",
  description: "Organize e separe as finanças pessoais (PF) e da empresa (PJ).",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const authed = await verifyToken((await cookies()).get(COOKIE)?.value, process.env.SESSION_SECRET);
  return (
    <html lang="pt-BR">
      <body>
        <nav>
          <span className="brand">Dual Finance Agent</span>
          {authed && (
            <>
              <Link href="/">Visão geral</Link>
              <Link href="/transacoes">Transações</Link>
              <Link href="/prolabore">Pró-labore</Link>
              <Link href="/metas">Metas</Link>
              <form action={logout}><button className="link" style={{ color: "inherit" }}>Sair</button></form>
            </>
          )}
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}