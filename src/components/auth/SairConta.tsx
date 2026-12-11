"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function SairConta() {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const router = useRouter();

  async function sair() {
    setOcupado(true);
    setErro("");
    try {
      const resposta = await fetch("/api/cliente/sair", { method: "POST", cache: "no-store" });
      if (!resposta.ok) throw new Error();
      router.replace("/entrar");
      router.refresh();
    } catch {
      setErro("Não foi possível encerrar a sessão agora. Tente novamente.");
      setOcupado(false);
    }
  }

  return <section className="space-y-3 rounded-2xl border border-borda bg-fundo p-5">
    <h2>Encerrar sessão</h2>
    <p>Saia da conta neste aparelho. Você pode entrar novamente quando quiser.</p>
    {erro && <p role="alert">{erro}</p>}
    <button type="button" onClick={() => void sair()} disabled={ocupado}
      className="min-h-12 rounded-lg border border-borda px-4 py-3 font-semibold disabled:opacity-60">
      {ocupado ? "Encerrando…" : "Sair da conta"}
    </button>
  </section>;
}
