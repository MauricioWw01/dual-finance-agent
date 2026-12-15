"use client";

import { useActionState } from "react";
import { addGoal, addProLabore, addTransaction, login } from "@/app/actions";

type A = (prev: string | null, form: FormData) => Promise<string | null>;

function Wrap({ action, children, label }: { action: A; children: React.ReactNode; label: string }) {
  const [err, run, pending] = useActionState(action, null);
  return (
    <form action={run} className="row">
      {children}
      <button disabled={pending}>{pending ? "Salvando…" : label}</button>
      {err && <p className="err" role="alert" style={{ flexBasis: "100%" }}>{err}</p>}
    </form>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

export function LoginForm() {
  return (
    <Wrap action={login} label="Entrar">
      <label>Senha<input name="password" type="password" required autoFocus /></label>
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