import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "./actions";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dual Finance Agent",
  description: "Organize e separe as finanças pessoais (PF) e da empresa (PJ).",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser().catch(() => null);
  return (
    <html lang="pt-BR">
      <body>
        <nav>
          <span className="brand">Dual Finance Agent</span>
          {user && (
            <>
              <Link href="/">Visão geral</Link>
              <Link href="/transacoes">Transações</Link>
              <Link href="/importar">Importar</Link>
              <Link href="/prolabore">Pró-labore</Link>
              <Link href="/metas">Metas</Link>
              {user.role === "admin" && <Link href="/usuarios">Usuários</Link>}
              <Link href="/conta">Minha conta</Link>
              <form action={logout}><button className="link" style={{ color: "inherit" }}>Sair</button></form>
            </>
          )}
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}