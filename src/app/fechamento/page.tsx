import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { formatBRL } from "@/lib/categorize";
import { currentMonth } from "@/lib/charts";
import { listProLabore, listTransactions } from "@/lib/data";
import { DISTRIBUTION_LABEL, analiseRetirada, type Retirada } from "@/lib/distribuicao";
import { FECH_STEPS, checkPairs, findPendencias, marginPct, parseStep, type FechRow } from "@/lib/fechamento";
import { buildScopeReport, resolvePeriod } from "@/lib/report";
import { companyFeaturesAllowed, monthBR } from "@/lib/validate";
import { getView } from "@/lib/view-server";
import { showProLabore } from "@/lib/view";

export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const dateBR = (d: string) => d.split("-").reverse().join("/");
type Mark = "ok" | "warn" | "info";
const MARK_TEXT: Record<Mark, string> = { ok: "✓", warn: "!", info: "•" };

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
  const period = resolvePeriod(first(sp.mes), undefined, now);
  const mes = period.key;
  const step = parseStep(first(sp.etapa));
  const yearStart = `${mes.slice(0, 4)}-01-01`;

  const [monthRowsRaw, ytdRowsRaw, labores] = await Promise.all([
    listTransactions({ userId: me.id, from: period.from, to: period.to, limit: 5000 }),
    listTransactions({ userId: me.id, scope: "PJ", from: yearStart, to: period.to, limit: 20000 }),
    listProLabore(me.id),
  ]);
  const rows = monthRowsRaw as FechRow[];
  const pj = buildScopeReport(rows.filter((r) => r.scope === "PJ"));
  const ytd = buildScopeReport(ytdRowsRaw.filter((r) => r.scope === "PJ"));
  const pend = findPendencias(rows);
  const pairs = checkPairs(rows);
  const laboreMes = labores.find((l) => l.month === mes) ?? null;
  const retMes = analiseRetirada(pj.resultCents, pj.distributionCents);
  const retYtd = analiseRetirada(ytd.resultCents, ytd.distributionCents);
  const distRows = rows.filter((r) => r.scope === "PJ" && r.profitDistributionId !== null);
  const margin = marginPct(pj.resultCents, pj.inCents);
  const toPF = pj.proLaboreCents + pj.distributionCents;

  const marks: Mark[] = [
    pend.total > 0 ? "warn" : "ok",
    laboreMes ? "ok" : "info",
    pairs.total > 0 ? "warn" : "ok",
    retMes.status !== "ok" || retYtd.status !== "ok" ? "warn" : "ok",
    "info",
  ];
  const q = (e: number) => `/fechamento?mes=${mes}&etapa=${e}`;

  return (
    <>
      <h1 className="noprint">Fechamento do mês — {monthBR(mes)}</h1>
      <p className="muted noprint">Passo a passo para conferir a empresa no mês antes de enviar ao contador. O assistente só mostra e aponta: nada é alterado aqui. Os impostos (DAS, INSS, IRRF) não são calculados pelo app; peça os valores ao seu contador.</p>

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
          <p className="muted">O app não calcula INSS nem IRRF do pró-labore. Confira esses valores e o Fator R com o seu contador.</p>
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
            <p className="muted">Guias a pagar (DAS, INSS, IRRF): o app ainda não calcula. Peça ao seu contador.</p>
            <h3>Situação das etapas</h3>
            <ul>
              {FECH_STEPS.slice(0, 4).map((name, i) => <li key={name}><Link href={q(i + 1)}>{i + 1}. {name}</Link>: {marks[i] === "ok" ? "✓ ok" : marks[i] === "warn" ? "! precisa de atenção" : "sem registro"}</li>)}
            </ul>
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
