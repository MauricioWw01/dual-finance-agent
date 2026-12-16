import { describe, expect, it } from "vitest";
import { IP_MAX_FAILS, USER_MAX_FAILS, lockMessage, loginKeys } from "./throttle";
import { USERNAME_RE, normalizeLoginUsername } from "./validate";
import { passwordError } from "./password";

describe("lockMessage", () => {
  it("fala em minutos, no singular e no plural, arredondando para cima", () => {
    expect(lockMessage(1)).toMatch(/1 minuto\./);
    expect(lockMessage(15)).toMatch(/15 minutos\./);
    expect(lockMessage(0.2)).toMatch(/1 minuto\./);
  });
});

describe("loginKeys", () => {
  it("controla por usuário digitado (minúsculo) e por IP", () => {
    expect(loginKeys("Ana", "1.2.3.4")).toEqual([{ key: "u:ana", max: USER_MAX_FAILS }, { key: "ip:1.2.3.4", max: IP_MAX_FAILS }]);
  });
  it("sem usuário digitado, só o IP", () => {
    expect(loginKeys("", "1.2.3.4")).toEqual([{ key: "ip:1.2.3.4", max: IP_MAX_FAILS }]);
  });
});

describe("usuário sem espaços", () => {
  it("aceita letras, números e . _ - @", () => {
    for (const u of ["MauricioPablo", "ana.silva", "a_b-c@d", "VGSam", "abc"]) expect(USERNAME_RE.test(u)).toBe(true);
  });
  it("recusa espaços, tamanho errado e símbolos", () => {
    for (const u of ["Mauricio Pablo", "ab", "x".repeat(33), "ana!", " ana", "ana "]) expect(USERNAME_RE.test(u)).toBe(false);
  });
  it("no login, espaços digitados são ignorados", () => {
    expect(normalizeLoginUsername(" Mauricio Pablo ")).toBe("MauricioPablo");
  });
});

describe("passwordError", () => {
  it("aceita de 8 a 128 caracteres sem espaço", () => {
    expect(passwordError("Abcdef1!")).toBeNull();
    expect(passwordError("a".repeat(128))).toBeNull();
  });
  it("recusa espaço, curta e longa demais", () => {
    expect(passwordError("senha com espaco")).not.toBeNull();
    expect(passwordError("1234567 ")).not.toBeNull();
    expect(passwordError("curta1!")).not.toBeNull();
    expect(passwordError("a".repeat(129))).not.toBeNull();
  });
});
