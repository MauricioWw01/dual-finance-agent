export const USER_MAX_FAILS = 5; // falhas por usuário digitado
export const IP_MAX_FAILS = 20; // falhas por IP
export const WINDOW_MINUTES = 15; // janela em que as falhas são contadas
export const LOCK_MINUTES = 15; // tempo de bloqueio ao atingir o limite

export function lockMessage(minutes: number): string {
  const m = Math.max(1, Math.ceil(minutes));
  return `Muitas tentativas de login. Tente novamente em ${m} ${m === 1 ? "minuto" : "minutos"}.`;
}

export type LoginKey = { key: string; max: number };

/** Chaves de controle: o usuário digitado (exista ou não, para não revelar quem existe) e o IP de origem. */
export function loginKeys(username: string, ip: string): LoginKey[] {
  const keys: LoginKey[] = [{ key: `ip:${ip.slice(0, 64)}`, max: IP_MAX_FAILS }];
  if (username) keys.unshift({ key: `u:${username.toLowerCase().slice(0, 64)}`, max: USER_MAX_FAILS });
  return keys;
}
