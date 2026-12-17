import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { logout } from "./actions";
import { setView } from "./view-actions";
import { getView } from "@/lib/view-server";
import "./globals.css";

export const metadata: Metadata = {
  title: "MPilot · Seu agente financeiro inteligente",
  description: "MPilot: seu aplicativo de agente financeiro inteligente. Organize e separe as finanças pessoais (PF) e da empresa (PJ).",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser().catch(() => null);
  const view = user ? (await getView(user.useMode)) ?? "ALL" : "ALL";
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html lang="pt-BR" data-theme={theme === "auto" ? undefined : theme}>
      <body>
        <nav>
          <Link href="/" className="brand">
            <img src="/brand/icon.png" alt="" width={28} height={28} />
            <strong>MPilot</strong>
            <span className="tagline">Seu aplicativo de agente financeiro inteligente</span>
          </Link>
          {user && user.useMode === "both" && (
            <form action={setView} className="viewswitch" role="group" aria-label="Contas em exibição">
              {([["ALL", "Tudo"], ["PF", "Pessoal"], ["PJ", "Empresa"]] as const).map(([v, label]) => (
                <button key={v} name="view" value={v} aria-pressed={view === v} className={view === v ? "on" : ""}>{label}</button>
              ))}
            </form>
          )}
          {user && (
            <>
              <Link href="/">Visão geral</Link>
              <Link href="/transacoes">Transações</Link>
              <Link href="/importar">Importar</Link>
              {view !== "PF" && <Link href="/prolabore">Pró-labore</Link>}
              {view !== "PF" && <Link href="/lucros">Lucros</Link>}
              {view !== "PF" && <Link href="/fechamento">Fechamento</Link>}
              <Link href="/relatorios">Relatórios</Link>
              <Link href="/orcamento">Orçamento</Link>
              <Link href="/metas">Metas</Link>
              {user.role === "admin" && <Link href="/usuarios">Usuários</Link>}
              <Link href="/conta">Minha conta</Link>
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