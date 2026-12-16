import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { DistributionForm } from "@/components/forms";
import { formatBRL } from "@/lib/categorize";
import { distributionYear, listDistributions } from "@/lib/data";
import { analiseRetirada, DISTRIBUTION_LABEL } from "@/lib/distribuicao";
import { getView } from "@/lib/view-server";
import { showProLabore } from "@/lib/view";

export const dynamic = "force-dynamic";

export default async function Lucros() {
  const me = await requireUser();
  const view = await getView(me.useMode);
  if (!showProLabore(view)) redirect("/"); // retirada de lucro é da empresa: some na visão pessoal, como o pró-labore
  const year = new Date().getFullYear();
  const [rows, y] = await Promise.all([listDistributions(me.id), distributionYear(me.id, year)]);
  const a = analiseRetirada(y.resultCents, y.takenCents);
  return (
    <>
      <h1>Distribuição de lucros</h1>
      <p className="muted">Registrar uma retirada cria a saída na PJ e a entrada correspondente na PF. Use <b>Antecipação</b> para retirar antes de apurar o lucro e <b>Distribuição apurada</b> quando o lucro já foi apurado. O app avisa quando as retiradas passam do resultado da empresa no ano.</p>
      {me.useMode === "pj" && <p className="muted">A entrada correspondente fica guardada na conta pessoal, que você não usa neste modo. Se um dia escolher o modo Pessoal + Empresa em Minha conta, ela aparece lá.</p>}

      <section className={`card${a.status === "ok" ? "" : " alert"}${a.status === "excedido" ? " over" : ""}`}>
        <h2>Retiradas em {year} x resultado da empresa</h2>
        {y.takenCents === 0 ? (
          <p className="muted">Nenhuma retirada registrada em {year}. Resultado da empresa no ano até agora: <b>{formatBRL(y.resultCents)}</b>.</p>
        ) : a.status === "excedido" ? (
          <p>
            <b>Atenção: você retirou {formatBRL(y.takenCents)}, {y.resultCents > 0 ? <>{formatBRL(a.excessoCents)} acima do resultado da empresa em {year} ({formatBRL(y.resultCents)})</> : <>e a empresa não tem resultado positivo em {year} ({formatBRL(y.resultCents)})</>}.</b>{" "}
            Retirada acima do lucro pode não ser aceita como distribuição de lucros. Converse com o seu contador antes de fechar o ano.
          </p>
        ) : a.status === "atencao" ? (
          <p><b>Cuidado: você já retirou {a.percentual}% do resultado da empresa em {year}</b> ({formatBRL(y.takenCents)} de {formatBRL(y.resultCents)}). Ainda cabem {formatBRL(a.margemCents)} sem passar do resultado.</p>
        ) : (
          <p>Dentro do resultado: você retirou {formatBRL(y.takenCents)} ({a.percentual}% dos {formatBRL(y.resultCents)} de resultado em {year}). Ainda cabem {formatBRL(a.margemCents)}.</p>
        )}
        <p className="muted">Antecipações {formatBRL(y.advanceCents)} · Distribuições apuradas {formatBRL(y.regularCents)}</p>
        <p className="muted">O resultado é uma <b>estimativa de caixa</b> (entradas da empresa menos saídas da empresa no ano, sem contar as retiradas de lucro). Não é o lucro contábil: confirme com o seu contador.</p>
      </section>

      <section className="card"><DistributionForm /></section>
      <section className="card">
        {rows.length === 0 ? <p className="muted">Nenhuma retirada de lucro registrada.</p> : (
          <table>
            <thead><tr><th>Data</th><th>Tipo</th><th>Valor</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id}><td>{r.date}</td><td>{DISTRIBUTION_LABEL[r.kind]}</td><td>{formatBRL(r.amountCents)}</td></tr>)}</tbody>
          </table>
        )}
        <p className="muted" style={{ marginTop: ".6rem" }}>Para corrigir ou excluir uma retirada (ou regularizar uma antecipação), use <Link href="/transacoes">Transações</Link>: a alteração vale para os dois lados.</p>
      </section>
    </>
  );
}
