"use client";

import { useState } from "react";
import { criarClienteSupabaseNavegador } from "@/lib/supabase/client";
import { callbackCadastroSenha } from "@/lib/auth/destino";

export function ReenviarConfirmacao({ email, destino = "/registrar" }: { email: string; destino?: string }) {
  const [mensagem, setMensagem] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function reenviar() {
    setOcupado(true);
    setMensagem("");
    try {
      const { error } = await criarClienteSupabaseNavegador().auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: callbackCadastroSenha(window.location.origin, destino) },
      });
      setMensagem(error
        ? "Não foi possível reenviar agora. Confira o endereço da conta ou tente novamente mais tarde."
        : "Se a conta precisar de confirmação, enviaremos um novo link para esse e-mail.");
    } catch {
      setMensagem("Não foi possível reenviar agora. Tente novamente mais tarde.");
    } finally {
      setOcupado(false);
    }
  }

  return <div className="space-y-3 rounded-2xl border border-borda bg-fundo p-5">
    <p>{email ? `Abra o link enviado para ${email} para confirmar sua conta.` : "Informe acima o e-mail da conta para pedir um novo link."}</p>
    <button type="button" onClick={reenviar} disabled={ocupado || !email} className="rounded-lg border border-borda px-4 py-3 font-semibold disabled:opacity-60">{ocupado ? "Enviando…" : "Reenviar confirmação"}</button>
    {mensagem && <p role="status">{mensagem}</p>}
  </div>;
}
