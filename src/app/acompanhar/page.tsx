import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { z } from "zod";
import { AcompanharClient } from "@/components/registro/AcompanharClient";

export const metadata: Metadata = {
  title: "Acompanhar relato",
  robots: { index: false, follow: false },
};

async function Formulario({ searchParams }: Pick<PageProps<"/acompanhar">, "searchParams">) {
  const { id } = await searchParams;
  const validado = z.uuid().safeParse(id);
  return <AcompanharClient idInicial={validado.data} />;
}

export default function AcompanharPage({ searchParams }: PageProps<"/acompanhar">) {
  return <article className="mx-auto max-w-[var(--width-reading)] space-y-5">
    <Link href="/" className="inline-flex min-h-12 items-center font-semibold underline">Voltar ao início</Link>
    <header>
      <h1>Acompanhar meu relato</h1>
      <p className="mt-2 text-texto-suave">Use o ID público para consultar o relato. Se ele foi removido, entre na conta que o enviou para consultar a mensagem privada.</p>
    </header>
    <noscript><p className="rounded-controle border border-borda bg-aviso-fundo p-4">Ative o JavaScript para consultar o acompanhamento.</p></noscript>
    <Suspense fallback={<p role="status">Preparando a consulta…</p>}><Formulario searchParams={searchParams} /></Suspense>
  </article>;
}
