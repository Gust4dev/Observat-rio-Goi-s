import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { criarClienteSupabaseServidor } from "@/lib/supabase/server";
import { ExcluirConta } from "@/components/auth/ExcluirConta";
import { TelefoneCliente } from "@/components/auth/TelefoneCliente";
import { SenhaCliente } from "@/components/auth/SenhaCliente";
import { SairConta } from "@/components/auth/SairConta";

export const metadata: Metadata = { title: "Minha conta", robots: { index: false, follow: false } };

async function DadosConta() {
  await connection();
  const supabase = await criarClienteSupabaseServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data, error } = await supabase.from("perfis_clientes").select("telefone,email_confirmado_para").eq("user_id", user.id).maybeSingle();
    return <>
      <section className="rounded-2xl border border-borda bg-fundo p-5"><h2>Conta vinculada</h2><p className="mt-2">{user.email}</p></section>
      <section className="space-y-2 rounded-2xl border border-borda bg-fundo p-5">
        <h2>Acompanhar um relato</h2>
        <p>Use o ID do relato para consultar a publicação. Se ela for removida, você pode consultar a mensagem privada com esta conta.</p>
        <Link href="/acompanhar" className="inline-flex min-h-12 items-center font-semibold underline">Abrir acompanhamento</Link>
      </section>
      {error ? <p role="alert">Não foi possível consultar o telefone da conta.</p> : <TelefoneCliente naConta telefoneAtual={data?.telefone ?? ""} />}
      {user.email && <SenhaCliente email={user.email} emailConfirmadoParaSenha={data?.email_confirmado_para ?? null} />}
      <SairConta />
      <ExcluirConta />
    </>;
  }
  return <section className="space-y-3 rounded-2xl border border-borda bg-fundo p-5">
    <p>Entre na sua conta para consultar as configurações.</p>
    <Link href="/entrar?next=/conta" className="inline-flex rounded-lg bg-acao px-4 py-3 font-semibold text-sobre-acao">Entrar</Link>
  </section>;
}

export default function ContaPage() {
  return <article className="mx-auto max-w-[var(--width-reading)] space-y-5">
    <Link href="/" className="inline-flex min-h-12 items-center font-semibold underline">Voltar ao início</Link>
    <header><h1>Minha conta</h1></header>
    <Suspense fallback={<p role="status">Consultando sua conta…</p>}><DadosConta /></Suspense>
  </article>;
}
