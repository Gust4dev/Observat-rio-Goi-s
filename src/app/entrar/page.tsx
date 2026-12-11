import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormularioAuth } from "@/components/auth/FormularioAuth";

export const metadata: Metadata = { title: "Entrar", robots: { index: false, follow: false } };

export default function EntrarPage() {
  return <article className="mx-auto max-w-[var(--width-reading)] space-y-5">
    <Link href="/" className="inline-flex min-h-12 items-center font-semibold underline">Voltar ao início</Link>
    <header><h1>Entrar na sua conta</h1></header>
    <Suspense fallback={<p role="status">Carregando formulário…</p>}><FormularioAuth modo="entrar" /></Suspense>
  </article>;
}
