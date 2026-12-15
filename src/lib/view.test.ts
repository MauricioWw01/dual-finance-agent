import { describe, expect, it } from "vitest";
import { resolveView } from "./view";

describe("resolveView", () => {
  it("modo só pessoal ou só empresa ignora o cookie", () => {
    expect(resolveView("pf", "PJ")).toBe("PF");
    expect(resolveView("pj", "PF")).toBe("PJ");
    expect(resolveView("pj")).toBe("PJ");
  });
  it("modo as duas segue o cookie, e valor inválido ou ausente vê tudo", () => {
    expect(resolveView("both", "PF")).toBe("PF");
    expect(resolveView("both", "PJ")).toBe("PJ");
    expect(resolveView("both", "ALL")).toBeNull();
    expect(resolveView("both", "xyz")).toBeNull();
    expect(resolveView("both")).toBeNull();
  });
});