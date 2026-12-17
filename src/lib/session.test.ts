import { describe, expect, it } from "vitest";
import { createToken, sessionStillValid, tokenIssuedAt } from "./session";

describe("validade da sessão após trocar a senha", () => {
  it("deduz o instante de emissão do token", async () => {
    const before = Math.floor(Date.now() / 1000);
    const t = await createToken(7, "segredo");
    const iat = tokenIssuedAt(t)!;
    expect(iat).toBeGreaterThanOrEqual(before);
    expect(iat).toBeLessThanOrEqual(before + 2);
    expect(tokenIssuedAt(undefined)).toBeNull();
    expect(tokenIssuedAt("lixo")).toBeNull();
  });
  it("sem marca, toda sessão vale", () => {
    expect(sessionStillValid(100, null)).toBe(true);
    expect(sessionStillValid(null, null)).toBe(true);
  });
  it("sessão anterior à marca cai; do mesmo segundo ou posterior vale", () => {
    const mark = new Date(1_000_000_500);
    expect(sessionStillValid(999_999, mark)).toBe(false);
    expect(sessionStillValid(1_000_000, mark)).toBe(true);
    expect(sessionStillValid(1_000_001, mark)).toBe(true);
    expect(sessionStillValid(null, mark)).toBe(false);
  });
});
