import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { formatBRL } from "@/lib/categorize";
import { currentMonth } from "@/lib/charts";
import { DISTRIBUTION_LABEL, type Retirada } from "@/lib/distribuicao";
import { FECH_STEPS, parseStep, type FechRow } from "@/lib/fechamento";
import { loadFechamento } from "@/lib/fechamento-data";
import { canCloseMonth } from "@/lib/lock";
import { closedReserve, getClosing } from "@/lib/lock-data";
import { closeMonth, reopenMonth } from "../fechamento-actions";
import { ConfirmButton } from "@/components/confirm-button";
import { loadImpostos } from "@/lib/impostos-data";
import { TAX_REFERENCIAS, vigenciaAviso } from "@/lib/tax-simples";
import { companyFeaturesAllowed, monthBR } from "@/lib/validate";
import { getView } from "@/lib/view-server";
import { showProLabore } from "@/lib/view";

export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const dateBR = (d: string) => d.split("-").reverse().join("/");
type Mark = "ok" | "warn" | "info";
const MARK_TEXT: Record<Mark, string> = { ok: "✓", warn: "!", info: "•" };
const AVISOS: Record<string, { text: string; good: boolean }> = {
  fechado: { text: "Mês fechado. Os lançamentos da empresa deste mês estão trancados.", good: true },
  reaberto: { text: "Mês reaberto. Os lançamentos da empresa deste mês podem ser alterados de novo.", good: true },
  "nao-terminou": { text: "Só é possível concluir um mês depois que ele terminar.", good: false },
  pares: { text: "Corrija os pares entre empresa e pessoa física (etapa 3) antes de concluir.", good: false },
  ciencia: { text: "Marque que está ciente dos avisos para concluir o mês.", good: false },
};
const dateTimeBR = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(d);

function TxList({ rows }: { rows: FechRow[] }) {
  return (
    <table>
      <thead><tr><th>Data</th><th>Conta</th><th>Descrição</th><th>Categoria</th><th>Valor</th><th /></tr></thead>
      <tbody>
        {rows.map((t) => (
          <tr key={t.id}>
            <td>{dateBR(t.date)}</td><td>{t.scope}</td><td>{t.description}</td><td>{t.category ?? "—"}</td>
            <td className={t.kind === "out" ? "out" : ""}>{t.kind === "out" ? "−" : "+"}{formatBRL(t.amountCents)}</td>
            <td>{t.proLaboreId === null && t.profitDistributionId === null && <Link href={`/transacoes/${t.id}/editar`}>Editar</Link>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RetiradaText({ r, label }: { r: Retirada; label: string }) {
  if (r.status === "excedido") return <p className="out"><strong>Atenção ({label}): as retiradas excederam o resultado apurado{r.excessoCents > 0 ? ` em ${formatBRL(r.excessoCents)}` : ""}.</strong> Esse excedente não deve ser tratado como lucro: converse com seu contador sobre como registrá-lo (por exemplo, como empréstimo ao sócio ou pró-labore complementar) para evitar problemas fiscais.</p>;
  if (r.status === "atencao") return <p><strong>Atenção ({label}):</strong> as retiradas já são {r.percentual}% do resultado. Ainda cabem {formatBRL(r.margemCents)}.</p>;
  return <p>{label[0].toUpperCase() + label.slice(1)}: retiradas dentro do resultado{r.percentual !== null ? ` (${r.percentual}%)` : ""}. Ainda cabem {formatBRL(r.margemCents)}.</p>;
}

export default async function Fechamento({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser();
  if (!companyFeaturesAllowed(me.useMode)) redirect("/");
  const view = await getView(me.useMode);
  if (!showProLabore(view)) redirect("/"); // fechamento é da empresa: não aparece na visão pessoal
  const sp = await searchParams;
  const now = currentMonth();
  const step = parseStep(first(sp.etapa));
  const { period, mes, rows, pj, pend, pairs, laboreMes, retMes, retYtd, margin } = await loadFechamento(me.id, first(sp.mes));
  const [closing, reserve] = await Promise.all([getClosing(me.id, mes), closedReserve(me.id, mes)]);
  const isClosed = closing?.status === "CLOSED";
  const imp = step === 5 ? await loadImpostos(me.id, mes, pj.inCents, laboreMes?.amountCents ?? pj.proLaboreCents, first(sp.anexo), first(sp.folha)) : null;
  const aviso = first(sp.aviso);
  const distRows = rows.filter((r) => r.scope === "PJ" && r.profitDistributionId !== null);
  const toPF = pj.proLaboreCents + pj.distributionCents;

  const marks: Mark[] = [
    pend.total > 0 ? "warn" : "ok",
    laboreMes ? "ok" : "info",
    pairs.total > 0 ? "warn" : "ok",
    retMes.status !== "ok" || retYtd.status !== "ok" ? "warn" : "ok",
    isClosed ? "ok" : "info",
  ];
  const q = (e: number) => `/fechamento?mes=${mes}&etapa=${e}`;

  return (
    <>
      <h1 className="noprint">Fechamento do mês — {monthBR(mes)}{isClosed && <span className="tag PJ" style={{ marginLeft: ".6rem", fontSize: ".8rem" }}>🔒 Fechado</span>}</h1>
      {aviso && AVISOS[aviso] && <p className={`noprint ${AVISOS[aviso].good ? "in" : "out"}`} role="status"><strong>{AVISOS[aviso].text}</strong></p>}
      <p className="muted noprint">Passo a passo para conferir a empresa no mês antes de enviar ao contador. Nas etapas 1 a 4 o assistente só mostra e aponta; o que muda é só concluir e trancar o mês, na etapa 5. Na etapa 5 há uma estimativa de DAS, INSS e IRRF (Simples Nacional); ela não substitui a apuração do seu contador.</p>

      <section className="card noprint">
        <form method="get" className="row"><input type="hidden" name="etapa" value={step} /><label>Mês<input name="mes" type="month" defaultValue={mes} /></label><button>Abrir mês</button></form>
      </section>

      <ol className="stepper noprint" aria-label="Etapas do fechamento">
        {FECH_STEPS.map((name, i) => (
          <li key={name} className={`${i + 1 === step ? "on" : ""} ${marks[i]}`}>
            <Link href={q(i + 1)} aria-current={i + 1 === step ? "step" : undefined}><span className="dot">{MARK_TEXT[marks[i]]}</span> {i + 1}. {name}</Link>
          </li>
        ))}
      </ol>

      {step === 1 && (
        <section className="card">
          <h2>1. Despesas da empresa</h2>
          <p className="muted">Gastos pessoais pagos pela empresa misturam as contas (confusão patrimonial). Revise o que parece pessoal e o que ficou sem categoria. Para corrigir, use &quot;Editar&quot; e ajuste a categoria; se for gasto pessoal, o certo é retirar como pró-labore ou lucro.</p>
          {pend.total === 0 ? <p className="in"><strong>✓ Nenhuma pendência neste mês.</strong></p> : (
            <>
              {pend.possiblePersonal.length > 0 && <><h3>Parecem gastos pessoais ({pend.possiblePersonal.length})</h3><TxList rows={pend.possiblePersonal} /></>}
              {pend.uncategorized.length > 0 && <><h3>Sem categoria definida ({pend.uncategorized.length})</h3><TxList rows={pend.uncategorized} /></>}
              <p className="muted">Você pode seguir mesmo com pendências; elas continuam aparecendo aqui enquanto a categoria não mudar.</p>
            </>
          )}
        </section>
      )}

      {step === 2 && (
        <section className="card">
          <h2>2. Pró-labore</h2>
          {laboreMes ? <p className="in"><strong>✓ Pró-labore de {monthBR(mes)}: {formatBRL(laboreMes.amountCents)}.</strong> Só pode haver um por mês; para corrigir o valor, edite em Transações.</p> : (
            <p>Nenhum pró-labore registrado em {monthBR(mes)}. Se os sócios receberam pró-labore, registre em <Link href="/prolabore">Pró-labore</Link> antes de fechar o mês.</p>
          )}
          <p className="muted">Na etapa 5 o app estima o INSS e o IRRF do pró-labore e o Fator R. Confira esses valores com o seu contador.</p>
        </section>
      )}

      {step === 3 && (
        <section className="card">
          <h2>3. Pares entre empresa e pessoa física</h2>
          <p className="muted">Todo pró-labore e toda retirada de lucro precisam ter a saída na empresa e a entrada na pessoa física, com o mesmo valor.</p>
          {pairs.total === 0 ? <p className="in"><strong>✓ {pairs.okPairs} {pairs.okPairs === 1 ? "par conferido" : "pares conferidos"}, nenhum problema.</strong></p> : (
            <>
              {pairs.broken.map((b) => (
                <div key={`${b.type}${b.id}`}><h3>{b.type === "prolabore" ? "Pró-labore" : "Retirada de lucro"} com problema</h3><p>{b.reason}</p><TxList rows={b.rows} /></div>
              ))}
              {pairs.manual.length > 0 && (
                <><h3>Lançados à mão, sem o par automático ({pairs.manual.length})</h3>
                  <p className="muted">Estes lançamentos têm categoria de pró-labore ou lucros, mas não foram criados em <Link href="/prolabore">Pró-labore</Link> ou <Link href="/lucros">Lucros</Link>, então não geram o outro lado. Exclua e registre pela tela certa.</p><TxList rows={pairs.manual} /></>
              )}
            </>
          )}
        </section>
      )}

      {step === 4 && (
        <section className="card">
          <h2>4. Resultado do mês e retiradas</h2>
          <table>
            <tbody>
              <tr><td>(+) Receitas da empresa</td><td>{formatBRL(pj.inCents)}</td></tr>
              <tr><td>(−) Despesas da empresa</td><td>{formatBRL(pj.outCents - pj.distributionCents - pj.proLaboreCents)}</td></tr>
              <tr><td>(−) Pró-labore</td><td>{formatBRL(pj.proLaboreCents)}</td></tr>
              <tr><td><strong>(=) Resultado do mês</strong></td><td><strong className={pj.resultCents < 0 ? "out" : ""}>{formatBRL(pj.resultCents)}</strong></td></tr>
              <tr><td>Retiradas de lucro no mês</td><td>{formatBRL(pj.distributionCents)}</td></tr>
            </tbody>
          </table>
          <p className="muted">É uma estimativa de caixa (o que entrou e saiu), não o lucro contábil. Impostos sobre o faturamento só aparecem aqui se você os lançou como despesa.</p>
          <RetiradaText r={retMes} label="no mês" />
          <RetiradaText r={retYtd} label={`acumulado em ${mes.slice(0, 4)} até ${monthBR(mes)}`} />
          {distRows.length > 0 && <><h3>Retiradas do mês</h3><table><thead><tr><th>Data</th><th>Descrição</th><th>Valor</th></tr></thead><tbody>{distRows.map((d) => <tr key={d.id}><td>{dateBR(d.date)}</td><td>{d.description.replace(/\(antecipacao\)/i, "(antecipação)")}</td><td>{formatBRL(d.amountCents)}</td></tr>)}</tbody></table></>}
          <p className="muted">Tipos de retirada: {Object.values(DISTRIBUTION_LABEL).join(" e ")}. Veja detalhes em <Link href="/lucros">Lucros</Link>.</p>
        </section>
      )}

      {step === 5 && (
        <>
          <section className="card">
            <h2>5. Resumo de {monthBR(mes)}</h2>
            <div className="grid">
              <div className="card"><p className="muted">Faturamento (receitas da empresa)</p><p><strong>{formatBRL(pj.inCents)}</strong></p></div>
              <div className="card"><p className="muted">Resultado e margem</p><p><strong className={pj.resultCents < 0 ? "out" : ""}>{formatBRL(pj.resultCents)}</strong>{margin !== null && <> · {margin}%</>}</p></div>
              <div className="card"><p className="muted">Pró-labore + retiradas (para a pessoa física)</p><p><strong>{formatBRL(toPF)}</strong></p><p className="muted">Pró-labore {formatBRL(pj.proLaboreCents)} · Lucros {formatBRL(pj.distributionCents)}</p></div>
            </div>
            {reserve.months > 0 && <p><strong>Lucro acumulado disponível nos meses fechados até {monthBR(mes)}:</strong> <span className={reserve.reserveCents < 0 ? "out" : ""}>{formatBRL(reserve.reserveCents)}</span> <span className="muted">(resultado menos retiradas, {reserve.months} {reserve.months === 1 ? "mês fechado" : "meses fechados"})</span></p>}
            <h3>Situação das etapas</h3>
            <ul>
              {FECH_STEPS.slice(0, 4).map((name, i) => <li key={name}><Link href={q(i + 1)}>{i + 1}. {name}</Link>: {marks[i] === "ok" ? "✓ ok" : marks[i] === "warn" ? "! precisa de atenção" : "sem registro"}</li>)}
            </ul>
          </section>
          {imp && <ImpostosCard mes={mes} imp={imp} pj={{ inCents: pj.inCents, proLaboreCents: laboreMes?.amountCents ?? pj.proLaboreCents }} />}
          <section className="card noprint">
            <h2>Concluir e trancar o mês</h2>
            {isClosed && closing ? (
              <>
                <p className="in"><strong>🔒 Mês fechado em {dateTimeBR(closing.closedAt)}.</strong> Os lançamentos da empresa de {monthBR(mes)} (inclusive pró-labore e retiradas de lucro) não podem ser criados, editados nem excluídos. A conta pessoal não é afetada.</p>
                <form action={reopenMonth}><input type="hidden" name="mes" value={mes} /><ConfirmButton message={`Reabrir ${monthBR(mes)}? Os lançamentos da empresa deste mês poderão ser alterados.`}>Reabrir mês</ConfirmButton></form>
              </>
            ) : !canCloseMonth(mes, now) ? (
              <p className="muted">Só dá para concluir e trancar um mês depois que ele terminar.</p>
            ) : pairs.total > 0 ? (
              <p className="out"><strong>Corrija os pares entre empresa e pessoa física (etapa 3) antes de concluir.</strong> Depois de fechado, o mês não aceita correções sem reabrir.</p>
            ) : (
              <form action={closeMonth}>
                <input type="hidden" name="mes" value={mes} />
                <p className="muted">Ao concluir, os lançamentos da empresa deste mês (inclusive pró-labore e retiradas de lucro) ficam trancados para criar, editar e excluir. Você pode reabrir quando precisar.</p>
                {(pend.total > 0 || retMes.status === "excedido" || retYtd.status === "excedido") && (
                  <label className="row"><input type="checkbox" name="ack" /> Estou ciente dos avisos deste mês ({[pend.total > 0 && `${pend.total} pendência${pend.total === 1 ? "" : "s"} na etapa 1`, (retMes.status === "excedido" || retYtd.status === "excedido") && "retiradas acima do resultado"].filter(Boolean).join(" e ")}).</label>
                )}
                <ConfirmButton message={`Concluir e trancar ${monthBR(mes)}?`}>Concluir e trancar mês</ConfirmButton>
              </form>
            )}
          </section>
          <section className="card noprint">
            <h2>Relatório para o contador</h2>
            <p className="muted">Abra o relatório do mês para imprimir/salvar em PDF ou baixe a planilha com todos os lançamentos.</p>
            <div className="row">
              <Link href={`/relatorios?mes=${mes}`} className="btnlink">Abrir relatório do mês (PDF)</Link>
              <a href={`/api/export?from=${period.from}&to=${period.to}`} className="btnlink">Baixar Excel do mês</a>
            </div>
          </section>
        </>
      )}

      <div className="row noprint" style={{ justifyContent: "space-between" }}>
        {step > 1 ? <Link href={q(step - 1)} className="btnlink">← Voltar</Link> : <span />}
        {step < FECH_STEPS.length ? <Link href={q(step + 1)} className="btnlink">Avançar →</Link> : <span />}
      </div>
    </>
  );
}

function ImpostosCard({ mes, imp, pj }: { mes: string; imp: Awaited<ReturnType<typeof loadImpostos>>; pj: { inCents: number; proLaboreCents: number } }) {
  const e = imp.estimativa;
  const aviso = vigenciaAviso(mes);
  const pct = (v: number) => `${(v * 100).toFixed(2).replace(".", ",")}%`;
  return (
    <section className="card">
      <h2>Impostos estimados (Simples Nacional)</h2>
      <p className="out"><strong>Estimativa para conversar com o seu contador. Não é apuração fiscal e não substitui o PGDAS-D, a GPS nem o DARF.</strong></p>
      {aviso && <p className="out">{aviso}</p>}
      <form method="get" className="row noprint">
        <input type="hidden" name="mes" value={mes} />
        <input type="hidden" name="etapa" value="5" />
        <label>Anexo<select name="anexo" defaultValue={imp.anexoEscolhido}><option value="auto">Automático (Fator R)</option><option value="III">Anexo III</option><option value="V">Anexo V</option></select></label>
        <label>Folha de salários dos últimos 12 meses (R$, opcional)<input name="folha" inputMode="decimal" defaultValue={imp.folhaExtraCents ? (imp.folhaExtraCents / 100).toFixed(2).replace(".", ",") : ""} placeholder="0,00" /></label>
        <button>Recalcular</button>
      </form>
      {imp.folhaInvalida && <p className="out">Valor da folha inválido: usei R$ 0,00.</p>}
      {!e.ok ? (
        <p className="out"><strong>A receita dos últimos 12 meses ({formatBRL(e.rbt12Cents)}) passa do limite de R$ 4.800.000,00 do Simples Nacional. Fale com o seu contador.</strong></p>
      ) : (
        <>
          <table>
            <tbody>
              <tr><td>Receita bruta do mês</td><td>{formatBRL(pj.inCents)}</td></tr>
              <tr><td>Receita dos 12 meses anteriores{e.rbt12Proporcional ? " (proporcional)" : ""}</td><td>{formatBRL(e.rbt12Cents)}</td></tr>
              <tr><td>Fator R</td><td>{e.fatorR === null ? "sem receita no período" : pct(e.fatorR)} <span className="muted">(mínimo de 28% para o Anexo III)</span></td></tr>
              <tr><td>Anexo aplicado</td><td>Anexo {e.anexo}{e.anexoAutomatico ? " (pelo Fator R)" : " (escolhido por você)"}</td></tr>
              <tr><td>Alíquota efetiva do DAS</td><td>{pct(e.aliquotaEfetiva)}</td></tr>
              <tr><td><strong>DAS estimado</strong></td><td><strong>{formatBRL(e.dasCents)}</strong></td></tr>
              <tr><td>INSS do pró-labore (11%) sobre {formatBRL(pj.proLaboreCents)}</td><td>{formatBRL(e.inssCents)}</td></tr>
              <tr><td>IRRF do pró-labore{e.irrf.redutor > 0 ? ` (já com o redutor de ${formatBRL(e.irrf.redutor)})` : ""}</td><td>{formatBRL(e.irrf.irrfCents)}</td></tr>
              <tr><td><strong>Total estimado do mês</strong></td><td><strong>{formatBRL(e.totalCents)}</strong></td></tr>
            </tbody>
          </table>
          <ul className="muted">
            {e.rbt12Proporcional && <li>Menos de 12 meses de histórico no MPilot: a receita dos 12 meses foi estimada pela média dos meses lançados ({imp.mesesAnteriores} {imp.mesesAnteriores === 1 ? "mês" : "meses"}), ou pela receita do mês no primeiro mês.</li>}
            <li>Folha do Fator R: pró-labore lançado ({formatBRL(imp.proLabore12Cents)}) mais a folha que você informou ({formatBRL(imp.folhaExtraCents)}). Salários e encargos de funcionários só entram se você informar acima.</li>
            <li>Considera toda a receita da empresa como serviço sujeito ao Anexo III ou V, um único sócio com pró-labore e nenhum dependente. Não calcula ISS fora do DAS, retenções, deduções nem atividades de outros anexos.</li>
            {e.acimaSublimite && <li><strong>Receita acima de R$ 3.600.000,00: ISS (e ICMS) passam a ser pagos fora do DAS.</strong> O valor acima não cobre isso.</li>}
            <li>O INSS patronal (20%) não é cobrado no Anexo III nem no V: já está dentro do DAS.</li>
          </ul>
        </>
      )}
      <p className="muted">Base das regras: {TAX_REFERENCIAS.join(" ")} As regras mudam por lei: o app guarda a data de vigência das tabelas e precisa ser revisado com um contador.</p>
    </section>
  );
}
