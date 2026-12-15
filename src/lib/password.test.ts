import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password", () => {
  it("valida a senha correta e rejeita a errada", () => {
    const h = hashPassword("segredo-123");
    expect(verifyPassword("segredo-123", h)).toBe(true);
    expect(verifyPassword("outra", h)).toBe(false);
  });
  it("gera hashes distintos (salt)", () => {
    expect(hashPassword("x1234567")).not.toBe(hashPassword("x1234567"));
  });
  it("rejeita formato inválido", () => {
    expect(verifyPassword("a", "lixo")).toBe(false);
  });
});