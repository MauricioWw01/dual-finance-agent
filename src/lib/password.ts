import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 128;

export const PASSWORD_ERROR = `A senha deve ter entre ${MIN_PASSWORD} e ${MAX_PASSWORD} caracteres e não pode ter espaços.`;

/** Regra para definir uma senha nova (login com senha antiga digitada igual continua funcionando). */
export function passwordError(password: string): string | null {
  if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD || /\s/.test(password)) return PASSWORD_ERROR;
  return null;
}

export function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string) {
  const [alg, saltHex, hashHex] = stored.split("$");
  if (alg !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}