export type ImageMime = "image/png" | "image/jpeg" | "image/webp";
export const MAX_WATERMARK_BYTES = 3 * 1024 * 1024; // abaixo do limite de ~4,5 MB por requisição da Vercel
export const MAX_WATERMARK_LABEL = "3 MB";

/** Identifica PNG/JPEG/WebP pelos primeiros bytes (não confia no nome nem no tipo informado pelo navegador). */
export function detectImage(b: Uint8Array): ImageMime | null {
  if (b.length > 12 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}
/** Mensagem de erro se a imagem passar do limite; null se estiver ok. Usada no navegador, antes do envio. */
export function logoSizeError(bytes: number): string | null {
  return bytes > MAX_WATERMARK_BYTES ? `Imagem muito grande (${Math.round(bytes / 1024)} KB). O máximo é ${MAX_WATERMARK_LABEL}.` : null;
}