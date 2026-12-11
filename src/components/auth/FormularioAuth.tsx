"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { criarClienteSupabaseNavegador } from "@/lib/supabase/client";
import { ReenviarConfirmacao } from "@/components/auth/ReenviarConfirmacao";
import { callbackAuth, callbackCadastroSenha, destinoLocalAuth } from "@/lib/auth/destino";

type Modo = "entrar" | "criar-conta";

export function FormularioAuth({ modo }: { modo: Modo }) {
  const parametros = useSearchParams();
  const router = useRouter();
  const destino = destinoLocalAuth(parametros.get("next"));
  const confirmacaoFalhou = parametros.has("confirmacao");
  const emailConfirmado = parametros.get("email_confirmado") === "1";
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [precisaConfirmar, setPrecisaConfirmar] = useState(false);
  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOcupado(true);
    setMensagem("");
    setPrecisaConfirmar(false);
    try {
      const supabase = criarClienteSupabaseNavegador();
      if (modo === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
        if (error) {
          if ("code" in error && error.code === "email_not_confirmed") {
            setPrecisaConfirmar(true);
            setMensagem("Confirme o e-mail enviado para sua conta antes de entrar e publicar.");
            return;
          }
          throw error;
        }
        router.push(destino);
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password: senha,
        options: { emailRedirectTo: callbackCadastroSenha(window.location.origin, destino) },
      });
      if (error) throw error;
      if (!data.session) {
        setPrecisaConfirmar(true);
        setMensagem("Se a conta precisar de confirmação, enviaremos um link para seu e-mail. Se você já acessa essa conta por outro meio, entre nela e configure uma senha em Minha conta.");
      } else {
        router.push(destino);
      }
    } catch {
      setMensagem(modo === "entrar"
        ? "Não foi possível entrar. Confira o e-mail e a senha e tente novamente."
        : "Não foi possível criar a conta. Confira os dados e tente novamente.");
    } finally {
      setOcupado(false);
    }
  }

  async function entrarComGoogle() {
    setOcupado(true);
    setMensagem("");
    try {
      const { error } = await criarClienteSupabaseNavegador().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callbackAuth(window.location.origin, destino) },
      });
      if (error) throw error;
    } catch {
      setMensagem("Não foi possível iniciar o acesso com Google. Tente novamente.");
      setOcupado(false);
    }
  }

  const criando = modo === "criar-conta";
  return <div className="mx-auto max-w-md space-y-5">
    <form onSubmit={enviar} className="space-y-4 rounded-2xl border border-borda bg-fundo p-5">
      <label className="block space-y-1 font-semibold" htmlFor="email">
        <span>E-mail</span>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full rounded-lg border border-borda px-3 py-3 font-normal" />
      </label>
      <label className="block space-y-1 font-semibold" htmlFor="senha">
        <span>Senha</span>
        <input id="senha" type="password" autoComplete={criando ? "new-password" : "current-password"} minLength={criando ? 8 : undefined} required value={senha} onChange={e => setSenha(e.target.value)} className="w-full rounded-lg border border-borda px-3 py-3 font-normal" />
      </label>
      <button type="submit" disabled={ocupado} className="w-full rounded-lg bg-acao px-4 py-3 font-semibold text-sobre-acao disabled:opacity-60">
        {ocupado ? "Aguarde…" : criando ? "Criar conta com e-mail" : "Entrar com e-mail"}
      </button>
    </form>
    <div className="flex items-center gap-3 text-sm text-texto-suave"><span className="h-px flex-1 bg-borda" />ou<span className="h-px flex-1 bg-borda" /></div>
    <button type="button" onClick={entrarComGoogle} disabled={ocupado} className="w-full rounded-lg border border-borda bg-fundo px-4 py-3 font-semibold disabled:opacity-60">
      Continuar com Google
    </button>
    {(mensagem || confirmacaoFalhou || emailConfirmado) && <p role="status" className="rounded-lg border border-borda bg-fundo p-4">{mensagem || (emailConfirmado ? "E-mail confirmado. Entre com sua senha para continuar." : "O link de confirmação não pôde ser concluído. Peça um novo e-mail e tente novamente.")}</p>}
    {(precisaConfirmar || confirmacaoFalhou) && <ReenviarConfirmacao email={email.trim()} destino={destino} />}
    {!destino.startsWith("/admin") && <p className="text-center text-sm">
      {criando ? <>Já tem conta? <Link className="underline" href={`/entrar?next=${encodeURIComponent(destino)}`}>Entrar</Link></> : <>Precisa criar uma conta? <Link className="underline" href={`/criar-conta?next=${encodeURIComponent(destino)}`}>Criar conta</Link></>}
    </p>}
  </div>;
}
