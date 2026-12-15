import { requireUser } from "@/lib/auth";
import { ImportForm } from "@/components/import-form";
import { getView } from "@/lib/view-server";

export const dynamic = "force-dynamic";

export default async function Importar() {
  const me = await requireUser();
  const scope = await getView(me.useMode);
  return (
    <>
      <h1>Importar extrato (CSV)</h1>
      <p className="muted">
        Exporte o extrato no internet banking em CSV. O arquivo precisa ter cabeçalho com <strong>Data</strong>, <strong>Descrição/Histórico</strong> e{" "}
        <strong>Valor</strong> (negativo = saída) ou colunas <strong>Débito</strong>/<strong>Crédito</strong>. Aceita separador ; , ou tab e datas dd/mm/aaaa.
        Você revisa tudo antes de importar, e lançamentos que já existem vêm desmarcados.
      </p>
      <ImportForm scope={scope} />
    </>
  );
}