// Sessão por cookie assinado (HMAC-SHA256, Web Crypto): token = "<userId>.<exp>.<assinatura>".
export const COOKIE = "dfa_session";
export const SESSION_TTL = 60 * 60 * 24 * 7;
const enc = new TextEncoder();

async function hmac(data: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function createToken(userId: number, secret: string, ttlSeconds = SESSION_TTL) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${userId}.${exp}`;
  return `${payload}.${await hmac(payload, secret)}`;
}

/** Retorna o id do usuário se o token for válido e não expirado; senão null. */
export async function verifyToken(token: string | undefined, secret: string | undefined): Promise<number | null> {
  if (!token || !secret) return null;
  const [uid, exp, sig] = token.split(".");
  if (!uid || !exp || !sig || Number(exp) < Date.now() / 1000) return null;
  if (!safeEqual(sig, await hmac(`${uid}.${exp}`, secret))) return null;
  const id = Number(uid);
  return Number.isInteger(id) ? id : null;
}

/** Momento (segundos) em que o token foi emitido, deduzido da expiração; null se malformado. */
export function tokenIssuedAt(token: string | undefined, ttlSeconds = SESSION_TTL): number | null {
  const exp = Number(token?.split(".")[1]);
  return Number.isFinite(exp) ? exp - ttlSeconds : null;
}

/** A sessão vale se foi emitida no mesmo segundo ou depois do último "derrubar sessões" do usuário. */
export function sessionStillValid(issuedAt: number | null, validFrom: Date | null): boolean {
  if (!validFrom) return true;
  return issuedAt !== null && issuedAt >= Math.floor(validFrom.getTime() / 1000);
}
