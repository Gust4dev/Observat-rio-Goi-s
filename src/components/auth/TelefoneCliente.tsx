"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { criarClienteSupabaseNavegador } from "@/lib/supabase/client";

export function TelefoneCliente({ naConta = false, telefoneAtual = "" }: { naConta?: boolean; telefoneAtual?: string }) {
  const router = useRouter();
  const [telefone, setTelefone] = useState(telefoneAtual);
  const [mensagem, setMensagem] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOcupado(true);
    setMensagem("");
    try {
      const { data, error } = await criarClienteSupabaseNavegador().rpc("cliente_atualizar_telefone", { p_telefone: telefone });
      if (error) {
        setMensagem(error.code === "23505"
          ? "Esse telefone já está associado a outra conta. Confira o número informado."
          : "Informe um telefone válido com DDD e tente novamente.");
        return;
      }
      if (typeof data === "string") setTelefone(data);
      if (naConta) setMensagem("Telefone atualizado.");
      router.refresh();
    } catch {
      setMensagem("Não foi possível salvar o telefone agora. Tente novamente.");
    } finally {
      setOcupado(false);
    }
  }

  return <form onSubmit={salvar} className="space-y-4 rounded-2xl border border-borda bg-fundo p-5">
    {naConta && <h2>Telefone</h2>}
    <p>Para publicar com e-mail e senha, informe um telefone único. O número não será confirmado por SMS.</p>
    <label className="block space-y-1 font-semibold" htmlFor="telefone-cliente">
      <span>Telefone com DDD</span>
      <input id="telefone-cliente" type="tel" inputMode="tel" autoComplete="tel" required value={telefone} onChange={e => setTelefone(e.target.value)} className="w-full rounded-lg border border-borda px-3 py-3 font-normal" placeholder="(62) 99999-0000" />
    </label>
    <button type="submit" disabled={ocupado} className="rounded-lg bg-acao px-4 py-3 font-semibold text-sobre-acao disabled:opacity-60">{ocupado ? "Salvando…" : naConta ? "Salvar telefone" : "Salvar e continuar"}</button>
    {mensagem && <p role="status">{mensagem}</p>}
  </form>;
}
