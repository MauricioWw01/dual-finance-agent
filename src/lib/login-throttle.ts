import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { LOCK_MINUTES, WINDOW_MINUTES, type LoginKey } from "@/lib/throttle";

/** Minutos que faltam para liberar (0 = sem bloqueio) considerando todas as chaves. */
export async function lockedMinutes(keys: LoginKey[]): Promise<number> {
  const list = sql.join(keys.map((k) => sql`${k.key}`), sql`, `);
  const res = await getDb().execute(sql`select coalesce(max(ceil(extract(epoch from (locked_until - now())) / 60)), 0)::int as m from login_attempt where key in (${list}) and locked_until > now()`);
  return Number((res.rows[0] as { m: number }).m) || 0;
}

/** Registra uma falha em cada chave (atômico) e devolve os minutos de bloqueio, se o limite foi atingido. */
export async function recordLoginFailure(keys: LoginKey[]): Promise<number> {
  const db = getDb();
  for (const { key, max } of keys) {
    await db.execute(sql`
      insert into login_attempt (key, failures, window_start, locked_until) values (${key}, 1, now(), null)
      on conflict (key) do update set
        failures = case when login_attempt.window_start < now() - make_interval(mins => ${WINDOW_MINUTES}) then 1 else login_attempt.failures + 1 end,
        window_start = case when login_attempt.window_start < now() - make_interval(mins => ${WINDOW_MINUTES}) then now() else login_attempt.window_start end,
        locked_until = case when (case when login_attempt.window_start < now() - make_interval(mins => ${WINDOW_MINUTES}) then 1 else login_attempt.failures + 1 end) >= ${max} then now() + make_interval(mins => ${LOCK_MINUTES}) else null end`);
  }
  await db.execute(sql`delete from login_attempt where window_start < now() - interval '1 day' and (locked_until is null or locked_until < now())`);
  return lockedMinutes(keys);
}

/** Login bem-sucedido: zera as falhas do usuário. */
export async function clearLoginFailures(key: string) {
  await getDb().execute(sql`delete from login_attempt where key = ${key}`);
}
