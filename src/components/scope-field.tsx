import type { Scope } from "@/db/schema";

/** Campo "Conta": com uma conta em visualização, ela é usada direto; senão o usuário escolhe. */
export function ScopeField({ scope, short = false }: { scope?: Scope | null; short?: boolean }) {
  if (scope) return <input type="hidden" name="scope" value={scope} />;
  return (
    <label>Conta
      <select name="scope"><option value="PF">{short ? "PF" : "Pessoal (PF)"}</option><option value="PJ">{short ? "PJ" : "Empresa (PJ)"}</option></select>
    </label>
  );
}