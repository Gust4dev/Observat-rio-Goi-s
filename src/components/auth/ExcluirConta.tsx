"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ExcluirConta() {
  const router = useRouter();
  const [mensagem, setMensagem] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function excluir() {
    if (!window.confirm("Excluir sua conta? Os relatos publicados serão mantidos sem vínculo com seu perfil.")) return;
    setOcupado(true);
    setMensagem("");
    try {
      const response = await fetch("/api/cliente/conta", { method: "DELETE", cache: "no-store" });
      if (!response.ok) throw new Error();
      router.replace("/");
      router.refresh();
    } catch {
      setMensagem("Não foi possível excluir a conta agora. Tente novamente.");
    } finally {
      setOcupado(false);
    }
  }

  return <div className="space-y-3 rounded-2xl border border-erro p-5">
    <h2>Excluir conta</h2>
    <p>Os relatos publicados continuam públicos, mas deixam de ficar associados a esta conta.</p>
    <button type="button" onClick={() => void excluir()} disabled={ocupado} className="rounded-lg border border-erro px-4 py-3 font-semibold text-erro disabled:opacity-60">{ocupado ? "Excluindo…" : "Excluir minha conta"}</button>
    {mensagem && <p role="status">{mensagem}</p>}
  </div>;
}
