"use client";

import { useActionState } from "react";
import { addGoal, addProLabore, addTransaction, login, updateTransaction } from "@/app/actions";
import { saveBudget } from "@/app/budget-actions";
import { changeOwnPassword, createUser, resetPassword, setWatermark } from "@/app/user-actions";

type A = (prev: string | null, form: FormData) => Promise<string | null>;

function Wrap({ action, children, label }: { action: A; children: React.ReactNode; label: string }) {
  const [err, run, pending] = useActionState(action, null);
  return (
    <form action={run} className="row">
      {children}
      <button disabled={pending}>{pending ? "Salvando…" : label}</button>
      {err === "ok" ? <p className="in" role="status" style={{ flexBasis: "100%" }}>Salvo com sucesso.</p> : err && <p className="err" role="alert" style={{ flexBasis: "100%" }}>{err}</p>}
    </form>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

export function LoginForm() {
  return (
    <Wrap action={login} label="Entrar">
      <label>Usuário<input name="username" autoComplete="username" required autoFocus /></label>
      <label>Senha<input name="password" type="password" autoComplete="current-password" required /></label>
    </Wrap>
  );
}

export function TransactionForm() {
  return (
    <Wrap action={addTransaction} label="Adicionar">
      <label>Conta<select name="scope"><option value="PF">Pessoal (PF)</option><option value="PJ">Empresa (PJ)</option></select></label>
      <label>Tipo<select name="kind"><option value="out">Saída</option><option value="in">Entrada</option></select></label>
      <label>Descrição<input name="description" required maxLength={200} /></label>
      <label>Valor (R$)<input name="amount" inputMode="decimal" required placeholder="0,00" /></label>
      <label>Data<input name="date" type="date" defaultValue={today()} required /></label>
      <label>Categoria (opcional)<input name="category" maxLength={60} placeholder="auto" /></label>
    </Wrap>
  );
}

export function ProLaboreForm() {
  return (
    <Wrap action={addProLabore} label="Registrar pró-labore">
      <label>Mês<input name="month" type="month" defaultValue={today().slice(0, 7)} required /></label>
      <label>Valor (R$)<input name="amount" inputMode="decimal" required placeholder="0,00" /></label>
    </Wrap>
  );
}

export function GoalForm() {
  return (
    <Wrap action={addGoal} label="Criar meta">
      <label>Nome<input name="name" required maxLength={80} /></label>
      <label>Conta<select name="scope"><option value="PF">PF</option><option value="PJ">PJ</option></select></label>
      <label>Alvo (R$)<input name="target" inputMode="decimal" required placeholder="0,00" /></label>
    </Wrap>
  );
}
export function CreateUserForm() {
  return (
    <Wrap action={createUser} label="Criar usuário">
      <label>Usuário<input name="username" required minLength={3} maxLength={32} autoComplete="off" /></label>
      <label>Nome<input name="name" required maxLength={80} /></label>
      <label>Senha<input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" /></label>
      <label>Perfil<select name="role"><option value="user">Usuário</option><option value="admin">Administrador</option></select></label>
      <label>Logomarca (opcional)<input name="file" type="file" accept="image/png,image/jpeg,image/webp" /></label>
    </Wrap>
  );
}

export function ResetPasswordForm({ id }: { id: number }) {
  return (
    <Wrap action={resetPassword} label="Trocar senha">
      <input type="hidden" name="id" value={id} />
      <input name="password" type="password" placeholder="Nova senha" required minLength={8} maxLength={128} autoComplete="new-password" aria-label="Nova senha" />
    </Wrap>
  );
}

export function ChangeOwnPasswordForm() {
  return (
    <Wrap action={changeOwnPassword} label="Alterar senha">
      <label>Senha atual<input name="current" type="password" required autoComplete="current-password" /></label>
      <label>Nova senha<input name="next" type="password" required minLength={8} autoComplete="new-password" /></label>
      <label>Confirmar<input name="confirm" type="password" required minLength={8} autoComplete="new-password" /></label>
    </Wrap>
  );
}
export function EditTransactionForm({ tx, categories }: {
  tx: { id: number; scope: "PF" | "PJ"; kind: "in" | "out"; description: string; amountCents: number; date: string; category: string | null };
  categories: string[];
}) {
  return (
    <Wrap action={updateTransaction} label="Salvar alterações">
      <input type="hidden" name="id" value={tx.id} />
      <label>Conta<select name="scope" defaultValue={tx.scope}><option value="PF">Pessoal (PF)</option><option value="PJ">Empresa (PJ)</option></select></label>
      <label>Tipo<select name="kind" defaultValue={tx.kind}><option value="out">Saída</option><option value="in">Entrada</option></select></label>
      <label>Descrição<input name="description" required maxLength={200} defaultValue={tx.description} /></label>
      <label>Valor (R$)<input name="amount" inputMode="decimal" required defaultValue={(tx.amountCents / 100).toFixed(2).replace(".", ",")} /></label>
      <label>Data<input name="date" type="date" required defaultValue={tx.date} /></label>
      <label>Categoria<input name="category" maxLength={60} list="cats" defaultValue={tx.category ?? ""} /></label>
      <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
    </Wrap>
  );
}
export function WatermarkForm({ userId }: { userId: number }) {
  return (
    <Wrap action={setWatermark} label="Enviar marca d'água">
      <input type="hidden" name="userId" value={userId} />
      <label>Imagem (PNG, JPG ou WebP, até 512 KB)<input name="file" type="file" accept="image/png,image/jpeg,image/webp" required /></label>
    </Wrap>
  );
}
export function BudgetForm({ categories }: { categories: string[] }) {
  return (
    <Wrap action={saveBudget} label="Salvar orçamento">
      <label>Conta<select name="scope"><option value="PF">Pessoal (PF)</option><option value="PJ">Empresa (PJ)</option></select></label>
      <label>Categoria<input name="category" required maxLength={60} list="exp-cats" placeholder="ex.: Alimentação" /></label>
      <datalist id="exp-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      <label>Limite mensal (R$)<input name="limit" inputMode="decimal" required placeholder="0,00" /></label>
    </Wrap>
  );
}