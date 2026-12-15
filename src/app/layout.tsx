import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "./actions";
import "./globals.css";

export const metadata: Metadata = {
  title: "MPilot · Seu agente financeiro inteligente",
  description: "MPilot: seu aplicativo de agente financeiro inteligente. Organize e separe as finanças pessoais (PF) e da empresa (PJ).",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser().catch(() => null);
  return (
    <html lang="pt-BR">
      <body>
        <nav>
          <Link href="/" className="brand">
            <img src="/brand/icon.png" alt="" width={28} height={28} />
            <strong>MPilot</strong>
            <span className="tagline">Seu aplicativo de agente financeiro inteligente</span>
          </Link>
          {user && (
            <>
              <Link href="/">Visão geral</Link>
              <Link href="/transacoes">Transações</Link>
              <Link href="/importar">Importar</Link>
              <Link href="/prolabore">Pró-labore</Link>
              <Link href="/orcamento">Orçamento</Link>
              <Link href="/metas">Metas</Link>
              {user.role === "admin" && <Link href="/usuarios">Usuários</Link>}
              <Link href="/conta">Minha conta</Link>
              <Link href="/conta" className="whoami" title={`Usuário: ${user.username}`}>{user.name}</Link>
              <form action={logout}><button className="link" style={{ color: "inherit" }}>Sair</button></form>
            </>
          )}
        </nav>
        {user && <div className="wm" aria-hidden="true" style={{ backgroundImage: `url(${user.hasWatermark ? `/api/watermark?v=${user.watermarkVersion}` : "/brand/watermark.png"})` }} />}
        <main>{children}</main>
      </body>
    </html>
  );
}