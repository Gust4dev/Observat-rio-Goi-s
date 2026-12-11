"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { criarClienteSupabaseNavegador } from "@/lib/supabase/client";
import { atualizarSenhaCliente, solicitarConfirmacaoEmailSenha } from "@/lib/auth/senha";

export function SenhaCliente({ email, emailConfirmadoParaSenha }: {
  email: string;
  emailConfirmadoParaSenha: string | null;
}) {
  const parametros = useSearchParams();
  const emailRecemConfirmado = parametros.get("senha_email_confirmado") === "1";
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [linkPendente, setLinkPendente] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const emailConfirmado = email.trim().toLowerCase() === emailConfirmadoParaSenha?.trim().toLowerCase();

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMensagem("");
    if (senha !== confirmacao) {
      setMensagem("As senhas não correspondem.");
      return;
    }
    setOcupado(true);
    try {
      const resultado = await atualizarSenhaCliente(criarClienteSupabaseNavegador(), {
        email,
        senha,
        origem: window.location.origin,
        emailConfirmadoParaSenha,
      });
      if (!resultado.ok) {
        setMensagem("Não foi possível atualizar a senha. Entre novamente na conta e tente outra vez.");
      } else if (resultado.confirmacao === "dispensada") {
        setMensagem("Senha atualizada.");
      } else {
        setLinkPendente(resultado.confirmacao === "pendente");
        setMensagem(resultado.confirmacao === "enviada"
          ? "Senha salva. Abra o link enviado para confirmar este e-mail antes de publicar usando e-mail e senha."
          : "Senha salva, mas o link não foi enviado. Peça um novo link antes de publicar usando e-mail e senha.");
      }
      setSenha("");
      setConfirmacao("");
    } catch {
      setMensagem("Não foi possível atualizar a senha. Tente novamente.");
    } finally {
      setOcupado(false);
    }
  }

  async function reenviar() {
    setOcupado(true);
    setMensagem("");
    try {
      const enviado = await solicitarConfirmacaoEmailSenha(criarClienteSupabaseNavegador(), email, window.location.origin);
      setLinkPendente(!enviado);
      setMensagem(enviado
        ? "Se a conta precisar de confirmação, enviaremos um link para esse e-mail."
        : "Não foi possível enviar o link agora. Tente novamente mais tarde.");
    } catch {
      setMensagem("Não foi possível enviar o link agora. Tente novamente mais tarde.");
    } finally {
      setOcupado(false);
    }
  }

  return <section className="space-y-4 rounded-2xl border border-borda bg-fundo p-5">
    <h2>Acesso à conta</h2>
    <p>Configure ou atualize uma senha para entrar com este e-mail. Para publicar usando e-mail e senha, confirme o endereço e informe um telefone único.</p>
    {emailConfirmado && <p>Este e-mail está confirmado para publicação quando você entrar com senha.</p>}
    <form onSubmit={salvar} className="space-y-3">
      <label className="block space-y-1 font-semibold" htmlFor="senha-conta">
        <span>Senha</span>
        <input id="senha-conta" type="password" autoComplete="new-password" minLength={8} required value={senha} onChange={e => setSenha(e.target.value)} className="w-full rounded-lg border border-borda px-3 py-3 font-normal" />
      </label>
      <label className="block space-y-1 font-semibold" htmlFor="confirmar-senha-conta">
        <span>Confirme a senha</span>
        <input id="confirmar-senha-conta" type="password" autoComplete="new-password" minLength={8} required value={confirmacao} onChange={e => setConfirmacao(e.target.value)} className="w-full rounded-lg border border-borda px-3 py-3 font-normal" />
      </label>
      <button type="submit" disabled={ocupado} className="rounded-lg bg-acao px-4 py-3 font-semibold text-sobre-acao disabled:opacity-60">{ocupado ? "Salvando…" : "Salvar senha"}</button>
    </form>
    {!emailConfirmado && <button type="button" onClick={() => void reenviar()} disabled={ocupado} className="min-h-12 underline disabled:opacity-60">{linkPendente ? "Reenviar confirmação de e-mail" : "Enviar confirmação de e-mail"}</button>}
    {(mensagem || emailRecemConfirmado) && <p role="status">{mensagem || "E-mail confirmado. Para publicar usando e-mail e senha, entre por esse método e informe um telefone único."}</p>}
  </section>;
}
