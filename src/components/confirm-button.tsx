"use client";

import type { ReactNode } from "react";

/** Botão de envio que pede confirmação antes de enviar o formulário. */
export function ConfirmButton({ message, children }: { message: string; children: ReactNode }) {
  return <button onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}>{children}</button>;
}
