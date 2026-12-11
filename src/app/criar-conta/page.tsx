import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormularioAuth } from "@/components/auth/FormularioAuth";

export const metadata: Metadata = { title: "Criar conta", robots: { index: false, follow: false } };

export default function CriarContaPage() {
  return <article className="mx-auto max-w-[var(--width-reading)] space-y-5">
    <Link href="/" className="inline-flex min-h-12 items-center font-semibold underline">Voltar ao início</Link>
    <header><h1>Criar conta de cliente</h1><p className="mt-2 text-texto-suave">Escolha e-mail e senha ou continue com Google. O cadastro é simples e gratuito.</p></header>
    <Suspense fallback={<p role="status">Carregando formulário…</p>}><FormularioAuth modo="criar-conta" /></Suspense>
  </article>;
}
