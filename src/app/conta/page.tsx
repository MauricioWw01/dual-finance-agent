import { requireUser } from "@/lib/auth";
import { ChangeOwnPasswordForm, UseModeForm, WatermarkForm } from "@/components/forms";
import { removeWatermark } from "../user-actions";
import { setTheme } from "../view-actions";
import { cookies } from "next/headers";
import { THEME_COOKIE, THEME_LABEL, parseTheme } from "@/lib/theme";

export const dynamic = "force-dynamic";

export default async function Conta() {
  const me = await requireUser();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <>
      <h1>Minha conta</h1>
      <p className="muted">{me.name} (@{me.username})</p>
      <section className="card"><h2>Alterar senha</h2><ChangeOwnPasswordForm /></section>
      <section className="card">
        <h2>Tema</h2>
        <p className="muted">Escolha a aparência do site. No automático, ele acompanha o tema claro ou escuro do seu aparelho. A escolha vale neste navegador.</p>
        <form action={setTheme} className="themeopt" role="group" aria-label="Tema">
          {(["auto", "light", "dark"] as const).map((t) => (
            <button key={t} name="theme" value={t} aria-pressed={theme === t}>{THEME_LABEL[t]}</button>
          ))}
        </form>
      </section>
      <section className="card">
        <h2>Modo de uso</h2>
        <p className="muted">Escolha o que você quer controlar. Quem usa só uma conta não vê a outra nem o pró-labore. Nada é apagado: você pode mudar quando quiser.</p>
        <UseModeForm current={me.useMode} />
      </section>
      <section className="card">
        <h2>Marca d&apos;água</h2>
        <p className="muted">Aparece discretamente ao fundo de todas as telas. Sem imagem enviada, é usada a marca MPilot.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="wmprev" alt="Marca d'água atual" src={me.hasWatermark ? `/api/watermark?v=${me.watermarkVersion}` : "/brand/watermark.png"} />
        <WatermarkForm userId={me.id} />
        {me.hasWatermark && (
          <form action={removeWatermark} style={{ marginTop: ".6rem" }}>
            <input type="hidden" name="userId" value={me.id} />
            <button className="link">Remover e voltar à marca MPilot</button>
          </form>
        )}
      </section>
    </>
  );
}