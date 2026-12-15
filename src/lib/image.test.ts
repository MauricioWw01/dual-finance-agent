import { describe, expect, it } from "vitest";
import { MAX_WATERMARK_BYTES, detectImage, logoSizeError } from "./image";

const pad = (a: number[]) => new Uint8Array([...a, ...new Array(16).fill(0)]);

describe("detectImage", () => {
  it("reconhece PNG, JPEG e WebP", () => {
    expect(detectImage(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(detectImage(pad([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectImage(new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50, 0, 0]))).toBe("image/webp");
  });
  it("rejeita SVG, HTML e lixo", () => {
    expect(detectImage(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).toBeNull();
    expect(detectImage(new TextEncoder().encode("<html></html>"))).toBeNull();
    expect(detectImage(new Uint8Array([]))).toBeNull();
  });
});
describe("logoSizeError", () => {
  it("aceita até o limite", () => {
    expect(logoSizeError(1)).toBeNull();
    expect(logoSizeError(MAX_WATERMARK_BYTES)).toBeNull();
  });
  it("recusa acima do limite, com o tamanho na mensagem", () => {
    expect(logoSizeError(MAX_WATERMARK_BYTES + 1)).toMatch(/muito grande.*512 KB/);
    expect(logoSizeError(3 * 1024 * 1024)).toMatch(/3072 KB/);
  });
});