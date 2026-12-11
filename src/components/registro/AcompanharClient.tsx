"use client";
import { useState } from "react";
import Link from "next/link";
import { AvisoConexao } from "@/components/AvisoConexao";

type Relato = { id: string; protocolo: string; titulo: string; situacao: string; moderacao: string; criado_em: string };
type MotivoPrivado = { estado: "encontrado"; motivo: string } | { estado: "ausente" | "entrar" };

export async function consultarMotivoPrivado(id: string, request = fetch): Promise<MotivoPrivado> {
  const response = await request(`/api/cliente/relatos/${encodeURIComponent(id)}/motivo-remocao`, {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (response.status === 401) return { estado: "entrar" };
  if (response.status === 404) return { estado: "ausente" };
  if (!response.ok) throw new Error("Não foi possível consultar a mensagem privada. Tente novamente.");
  const data: { motivo?: unknown } = await response.json();
  if (typeof data.motivo !== "string") throw new Error("Não foi possível ler a mensagem privada.");
  return { estado: "encontrado", motivo: data.motivo };
}

export function AcompanharClient({ idInicial = "" }: { idInicial?: string }) {
  const [id, setId] = useState(idInicial); const [relato, setRelato] = useState<Relato | null>(null);
  const [mensagem, setMensagem] = useState(""); const [carregando, setCarregando] = useState(false);
  const [privado, setPrivado] = useState<MotivoPrivado | null>(null);
  async function consultar() {
    setCarregando(true); setMensagem(""); setRelato(null); setPrivado(null);
    try {
      const r = await fetch("/api/acompanhar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }), cache: "no-store" });
      if (r.status === 404) throw new Error("O relato não está disponível publicamente. Se foi você quem publicou, use a opção Consultar motivo privado.");
      const data = await r.json();
      if (!r.ok) throw new Error("Não foi possível carregar este relato.");
      setRelato(data); setId(data.id);
    } catch (e) { setMensagem(e instanceof Error ? e.message : "Falha ao carregar."); }
    finally { setCarregando(false); }
  }
  async function consultarPrivado() {
    setCarregando(true); setMensagem(""); setRelato(null); setPrivado(null);
    try { setPrivado(await consultarMotivoPrivado(id.trim())); }
    catch (error) { setMensagem(error instanceof Error ? error.message : "Falha ao consultar a mensagem privada."); }
    finally { setCarregando(false); }
  }
  return <section className="space-y-5" aria-live="polite"><AvisoConexao />
    <label className="block">ID público do relato<input value={id} disabled={carregando} onChange={e => { setId(e.target.value); setPrivado(null); setRelato(null); setMensagem(""); }} className="mt-2 min-h-12 w-full rounded-controle border border-borda px-3" placeholder="Cole o UUID do relato" /></label>
    <div className="flex flex-wrap gap-3">
      <button disabled={carregando || !id.trim()} onClick={() => void consultar()} className="min-h-12 rounded-controle border border-borda px-4">{carregando ? "Carregando…" : "Consultar relato público"}</button>
      <button disabled={carregando || !id.trim()} onClick={() => void consultarPrivado()} className="min-h-12 rounded-controle border border-borda px-4">Consultar motivo privado</button>
    </div>
    {mensagem && <p role="status">{mensagem}</p>}
    {relato && <article className="rounded-cartao border border-borda p-5"><h2>{relato.titulo}</h2><p>Protocolo: {relato.protocolo}</p><p>Situação: {relato.situacao}</p><p>Moderação: {relato.moderacao}</p><p>Enviado em: {new Date(relato.criado_em).toLocaleString("pt-BR")}</p></article>}
    {privado?.estado === "entrar" && <p><Link className="underline" href={`/entrar?next=${encodeURIComponent(`/acompanhar?id=${encodeURIComponent(id)}`)}`}>Entre na conta que enviou o relato</Link> para consultar a mensagem privada.</p>}
    {privado?.estado === "ausente" && <p>Nenhuma mensagem privada disponível para esta conta e este relato.</p>}
    {privado?.estado === "encontrado" && <article className="rounded-cartao border border-borda p-5"><h2>Motivo privado da remoção</h2><p className="mt-2 whitespace-pre-wrap">{privado.motivo}</p></article>}
  </section>;
}
