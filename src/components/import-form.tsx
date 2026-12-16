"use client";
import { ScopeField } from "./scope-field";
import type { Scope } from "@/db/schema";

import Link from "next/link";
import { useActionState } from "react";
import { confirmImport, previewImport } from "@/app/import-actions";
import { formatBRL } from "@/lib/categorize";
import type { ImportState, PreviewState } from "@/lib/csv";

export function ImportForm({ scope }: { scope?: Scope | null }) {
  const [preview, previewAction, previewing] = useActionState<PreviewState, FormData>(previewImport, null);
  const [result, confirmAction, importing] = useActionState<ImportState, FormData>(confirmImport, null);
  const rows = preview?.rows;
  const done = (result?.imported ?? 0) > 0;

  return (
    <>
      <section className="card">
        <h2>1. Enviar extrato</h2>
        <form action={previewAction} className="row">
          <ScopeField scope={scope} />
          <label>Arquivo CSV<input name="file" type="file" accept=".csv,.txt,text/csv" required /></label>
          <button disabled={previewing}>{previewing ? "Lendo…" : "Pré-visualizar"}</button>
          {preview?.error && <p className="err" role="alert" style={{ flexBasis: "100%" }}>{preview.error}</p>}
        </form>
      </section>

      {rows && !done && (
        <section className="card">
          <h2>2. Revisar e importar</h2>
          <p className="muted">
            {preview.fileName}: {rows.length} transações para a conta {preview.scope}
            {preview.skipped ? ` (${preview.skipped} linhas ignoradas: saldos, totais, vazias, data inexistente ou valor acima de R$ 21.474.836,47)` : ""}. Possíveis duplicadas vêm desmarcadas. Você pode corrigir a categoria de qualquer linha antes de importar.
          </p>
          <form action={confirmAction}>
            <input type="hidden" name="scope" value={preview.scope} />
            <input type="hidden" name="payload" value={JSON.stringify(rows.map(({ duplicate, ...r }) => (void duplicate, r)))} />
            <datalist id="import-cats">{(preview.categories ?? []).map((c) => <option key={c} value={c} />)}</datalist>
            <table>
              <thead><tr><th /><th>Data</th><th>Descrição</th><th>Categoria</th><th>Valor</th><th /></tr></thead>
              <tbody>{rows.map((r, i) => (
                <tr key={i}>
                  <td><input type="checkbox" name="sel" value={i} defaultChecked={!r.duplicate} aria-label={`Importar linha ${i + 1}`} /></td>
                  <td>{r.date}</td>
                  <td>{r.description}</td>
                  <td><input name="cat" defaultValue={r.category} maxLength={60} list="import-cats" aria-label={`Categoria da linha ${i + 1}`} style={{ minWidth: "9rem" }} /></td>
                  <td className={r.kind}>{r.kind === "out" ? "−" : "+"}{formatBRL(r.amountCents)}</td>
                  <td>{r.duplicate && <span className="muted">já existe</span>}</td>
                </tr>
              ))}</tbody>
            </table>
            <p style={{ marginTop: ".8rem" }}><button disabled={importing}>{importing ? "Importando…" : "Importar selecionadas"}</button></p>
            {result?.error && <p className="err" role="alert">{result.error}</p>}
          </form>
        </section>
      )}

      {done && (
        <section className="card">
          <p className="in" role="status">{result!.imported} transações importadas com sucesso.</p>
          <p><Link href="/transacoes">Ver transações</Link></p>
        </section>
      )}
    </>
  );
}