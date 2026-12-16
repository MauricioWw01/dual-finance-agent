import { describe, expect, it } from "vitest";
import { pctOf, reached } from "./percent";

describe("pctOf", () => {
  it("arredonda para baixo enquanto não passou do total", () => {
    expect(pctOf(795, 1000)).toBe(79);
    expect(pctOf(996, 1000)).toBe(99);
    expect(pctOf(1000, 1000)).toBe(100);
    expect(pctOf(1, 3)).toBe(33);
  });
  it("arredonda para cima só quando passou do total", () => {
    expect(pctOf(1001, 1000)).toBe(101);
    expect(pctOf(1250, 1000)).toBe(125);
  });
  it("casos vazios", () => {
    expect(pctOf(0, 1000)).toBe(0);
    expect(pctOf(500, 0)).toBe(0);
  });
});

describe("reached", () => {
  it("compara valores exatos", () => {
    expect(reached(7999, 10000, 80)).toBe(false);
    expect(reached(8000, 10000, 80)).toBe(true);
    expect(reached(1, 0, 80)).toBe(false);
  });
});
