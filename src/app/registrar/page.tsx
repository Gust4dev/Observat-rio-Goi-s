import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { listarCategorias, listarMunicipios } from "@/lib/dados/consultas";
import { publicacaoTextoImediata } from "@/lib/registro/staging";
import { RegistrarForm, SemJavaScript } from "@/components/registro/RegistrarForm";
import { criarClienteSupabaseServidor } from "@/lib/supabase/server";
import { codigoElegibilidadeBanco } from "@/lib/auth/cliente";
import { TelefoneCliente } from "@/components/auth/TelefoneCliente";
import { ReenviarConfirmacao } from "@/components/auth/ReenviarConfirmacao";

export const metadata: Metadata = {
  title: "Registrar um problema",
  robots: { index: false, follow: false },
};

type Consulta = Promise<{ municipio?: string | string[] }>;

async function FormularioRegistroRuntime({ searchParams }: { searchParams: Consulta }) {
  // Os segredos são lidos por requisição, dentro do limite Suspense do shell estático.
  await connection();
  const consulta = await searchParams;
  const municipioInicial = typeof consulta.municipio === "string" ? consulta.municipio : "";
  const retorno = municipioInicial ? `/registrar?municipio=${encodeURIComponent(municipioInicial)}` : "/registrar";
  const supabase = await criarClienteSupabaseServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <section className="space-y-4 rounded-2xl border border-borda bg-fundo p-5">
    <p>Entre ou crie uma conta antes de enviar um relato.</p>
    <div className="flex flex-wrap gap-3"><Link className="rounded-lg bg-acao px-4 py-3 font-semibold text-sobre-acao" href={`/entrar?next=${encodeURIComponent(retorno)}`}>Entrar</Link><Link className="rounded-lg border border-borda px-4 py-3 font-semibold" href={`/criar-conta?next=${encodeURIComponent(retorno)}`}>Criar conta</Link></div>
  </section>;

  const { data: codigo, error: erroElegibilidade } = await supabase.rpc("elegibilidade_publicacao");
  if (erroElegibilidade) return <p role="alert" className="rounded-2xl border border-borda bg-fundo p-5">Não foi possível verificar sua conta. Tente novamente em instantes.</p>;
  const elegibilidade = codigoElegibilidadeBanco(codigo);
  if (!elegibilidade.permitido && elegibilidade.codigo === "email_nao_confirmado") {
    return <ReenviarConfirmacao email={user.email ?? ""} destino={retorno} />;
  }
  if (!elegibilidade.permitido && elegibilidade.codigo === "telefone_obrigatorio") {
    return <TelefoneCliente />;
  }
  if (!elegibilidade.permitido && elegibilidade.codigo === "telefone_indisponivel") {
    return <TelefoneCliente />;
  }

  let municipios: { slug: string; nome: string }[] = [];
  let categorias: { slug: string; nome: string }[] = [];
  try { [municipios, categorias] = await Promise.all([listarMunicipios(), listarCategorias()]); }
  catch { /* formulário permanece sem opções se o Supabase estiver indisponível */ }
  return <RegistrarForm userId={user.id} municipioInicial={municipioInicial} municipios={municipios} categorias={categorias} fotosHabilitadas publicacaoImediata={publicacaoTextoImediata()} />;
}

export default function RegistrarPage({ searchParams }: { searchParams: Consulta }) {
  return <article className="mx-auto max-w-[var(--width-reading)] space-y-5">
    <Link href="/" className="inline-flex min-h-12 items-center font-semibold underline">Voltar ao início</Link>
    <header>
      <h1>Registrar um problema</h1>
      <p className="mt-2 text-texto-suave">Entre na sua conta para enviar e acompanhar relatos. Seu vínculo com o relato fica privado.</p>
    </header>
    <SemJavaScript />
    <Suspense fallback={<p role="status" aria-busy="true">Verificando disponibilidade do registro…</p>}>
      <FormularioRegistroRuntime searchParams={searchParams} />
    </Suspense>
  </article>;
}
