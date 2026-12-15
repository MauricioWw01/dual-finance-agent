"use client";

import Link from "next/link";

/** Tela de erro amigável: em vez da página de falha do framework, oferece tentar de novo ou voltar ao início. */
export default function Erro({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="card" role="alert">
      <h1>Algo deu errado</h1>
      <p className="muted">Não foi possível concluir essa ação. Seus dados não foram perdidos. Se foi um envio de imagem, confira se o arquivo é PNG, JPG ou WebP de até 3 MB.</p>
      <p style={{ display: "flex", gap: ".8rem", alignItems: "center" }}>
        <button type="button" onClick={() => reset()}>Tentar de novo</button>
        <Link href="/">Ir para o início</Link>
      </p>
    </section>
  );
}
