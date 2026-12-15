import { describe, expect, it } from "vitest";
import { parseTheme } from "./theme";

describe("parseTheme", () => {
  it("aceita claro e escuro", () => {
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("dark")).toBe("dark");
  });
  it("qualquer outro valor é automático", () => {
    expect(parseTheme(undefined)).toBe("auto");
    expect(parseTheme(null)).toBe("auto");
    expect(parseTheme("")).toBe("auto");
    expect(parseTheme("roxo")).toBe("auto");
    expect(parseTheme("auto")).toBe("auto");
  });
});
