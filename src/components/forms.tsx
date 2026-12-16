"use client";

import { useActionState } from "react";
import { addDistribution, addGoal, addProLabore, addTransaction, login, updateDistribution, updateGoal, updateProLabore, updateTransaction } from "@/app/actions";
import { saveBudget } from "@/app/budget-actions";
import { ScopeField } from "./scope-field";
import type { Scope, UseMode } from "@/db/schema";
import { USE_MODE_LABEL, useModeValues } from "@/lib/view";
import { logoSizeError } from "@/lib/image";
import { changeOwnPassword, setUseMode, createUser, resetPassword, setWatermark } from "@/app/user-actions";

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

export function TransactionForm({ scope }: { scope?: Scope | null }) {
  return (
    <Wrap action={addTransaction} label="Adicionar">
      <ScopeField scope={scope} />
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

export function DistributionForm() {
  return (
    <Wrap action={addDistribution} label="Registrar retirada de lucro">
      <label>Tipo<select name="kind" defaultValue="advance"><option value="advance">Antecipação (antes de apurar o lucro)</option><option value="regular">Distribuição apurada</option></select></label>
      <label>Valor (R$)<input name="amount" inputMode="decimal" required placeholder="0,00" /></label>
      <label>Data<input name="date" type="date" defaultValue={today()} required /></label>
    </Wrap>
  );
}

export function GoalForm({ scope }: { scope?: Scope | null }) {
  return (
    <Wrap action={addGoal} label="Criar meta">
      <label>Nome<input name="name" required maxLength={80} /></label>
      <ScopeField scope={scope} short />
      <label>Alvo (R$)<input name="target" inputMode="decimal" required placeholder="0,00" /></label>
    </Wrap>
  );
}
export function CreateUserForm() {
  return (
    <Wrap action={createUser} label="Criar usuário">
      <label>Usuário (sem espaços)<input name="username" required minLength={3} maxLength={32} pattern="[A-Za-z0-9._@\-]+" title="Sem espaços: letras, números, . _ - @" autoComplete="off" /></label>
      <label>Nome<input name="name" required maxLength={80} /></label>
      <label>Senha (sem espaços)<input name="password" type="password" required minLength={8} maxLength={128} pattern="\S+" title="Sem espaços" autoComplete="new-password" /></label>
      <label>Perfil<select name="role"><option value="user">Usuário</option><option value="admin">Administrador</option></select></label>
      <label>Modo de uso<select name="mode" defaultValue="both">{useModeValues.map((m) => <option key={m} value={m}>{USE_MODE_LABEL[m]}</option>)}</select></label>
      <label>Logomarca (opcional, até 3 MB)<LogoInput /></label>
    </Wrap>
  );
}

export function ResetPasswordForm({ id }: { id: number }) {
  return (
    <Wrap action={resetPassword} label="Trocar senha">
      <input type="hidden" name="id" value={id} />
      <input name="password" type="password" placeholder="Nova senha" required minLength={8} maxLength={128} pattern="\S+" title="Sem espaços" autoComplete="new-password" aria-label="Nova senha" />
    </Wrap>
  );
}

export function ChangeOwnPasswordForm() {
  return (
    <Wrap action={changeOwnPassword} label="Alterar senha">
      <label>Senha atual<input name="current" type="password" required autoComplete="current-password" /></label>
      <label>Nova senha (sem espaços)<input name="next" type="password" required minLength={8} maxLength={128} pattern="\S+" title="Sem espaços" autoComplete="new-password" /></label>
      <label>Confirmar<input name="confirm" type="password" required minLength={8} maxLength={128} pattern="\S+" title="Sem espaços" autoComplete="new-password" /></label>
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
export function EditProLaboreForm({ tx }: { tx: { id: number; amountCents: number; date: string } }) {
  return (
    <Wrap action={updateProLabore} label="Salvar alterações">
      <input type="hidden" name="id" value={tx.id} />
      <label>Valor (R$)<input name="amount" inputMode="decimal" required defaultValue={(tx.amountCents / 100).toFixed(2).replace(".", ",")} /></label>
      <label>Data<input name="date" type="date" required defaultValue={tx.date} /></label>
    </Wrap>
  );
}
export function EditDistributionForm({ tx, kind }: { tx: { id: number; amountCents: number; date: string }; kind: "advance" | "regular" }) {
  return (
    <Wrap action={updateDistribution} label="Salvar alterações">
      <input type="hidden" name="id" value={tx.id} />
      <label>Tipo<select name="kind" defaultValue={kind}><option value="advance">Antecipação (antes de apurar o lucro)</option><option value="regular">Distribuição apurada</option></select></label>
      <label>Valor (R$)<input name="amount" inputMode="decimal" required defaultValue={(tx.amountCents / 100).toFixed(2).replace(".", ",")} /></label>
      <label>Data<input name="date" type="date" required defaultValue={tx.date} /></label>
    </Wrap>
  );
}
export function EditGoalForm({ goal }: { goal: { id: number; name: string; targetCents: number; savedCents: number } }) {
  const brl = (c: number) => (c / 100).toFixed(2).replace(".", ",");
  return (
    <Wrap action={updateGoal} label="Salvar alterações">
      <input type="hidden" name="id" value={goal.id} />
      <label>Nome<input name="name" required maxLength={80} defaultValue={goal.name} /></label>
      <label>Alvo (R$)<input name="target" inputMode="decimal" required defaultValue={brl(goal.targetCents)} /></label>
      <label>Valor guardado (R$)<input name="saved" inputMode="decimal" required defaultValue={brl(goal.savedCents)} /></label>
    </Wrap>
  );
}
export function WatermarkForm({ userId }: { userId: number }) {
  return (
    <Wrap action={setWatermark} label="Enviar marca d'água">
      <input type="hidden" name="userId" value={userId} />
      <label>Imagem (PNG, JPG ou WebP, até 3 MB)<LogoInput required /></label>
    </Wrap>
  );
}
export function BudgetForm({ categories, scope }: { categories: string[]; scope?: Scope | null }) {
  return (
    <Wrap action={saveBudget} label="Salvar orçamento">
      <ScopeField scope={scope} />
      <label>Categoria<input name="category" required maxLength={60} list="exp-cats" placeholder="ex.: Alimentação" /></label>
      <datalist id="exp-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      <label>Limite mensal (R$)<input name="limit" inputMode="decimal" required placeholder="0,00" /></label>
    </Wrap>
  );
}
export function UseModeForm({ current }: { current: UseMode }) {
  return (
    <Wrap action={setUseMode} label="Salvar modo de uso">
      <label>Eu quero controlar<select name="mode" defaultValue={current}>{useModeValues.map((m) => <option key={m} value={m}>{USE_MODE_LABEL[m]}</option>)}</select></label>
    </Wrap>
  );
}
/** Campo de imagem que recusa arquivos grandes no navegador (o servidor corta envios acima do limite da plataforma sem mensagem amigável). */
function LogoInput({ required }: { required?: boolean }) {
  return (
    <input
      name="file"
      type="file"
      accept="image/png,image/jpeg,image/webp"
      required={required}
      onChange={(e) => {
        const f = e.currentTarget.files?.[0];
        const msg = f ? logoSizeError(f.size) : null;
        e.currentTarget.setCustomValidity(msg ?? "");
        if (msg) e.currentTarget.reportValidity();
      }}
    />
  );
}