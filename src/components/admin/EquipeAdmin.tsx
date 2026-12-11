"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import catalogo from "@/lib/seguranca/papeis.json";
import { pode, type PapelAdmin } from "@/lib/seguranca/permissoes";

type Membro = { user_id: string; papel: PapelAdmin; email: string | null; ativo: boolean };
type Operar = <T = unknown>(caminho: string, corpo?: unknown) => Promise<T>;
const papeisEditaveis = Object.entries(catalogo.papeis).filter(([papel]) => papel !== "dev");

export function EquipeAdmin({ papel, ocupado, operar }: { papel: unknown; ocupado: boolean; operar: Operar }) {
  const podeConvidar = pode(papel, "convidar_moderador");
  const podeGerir = pode(papel, "gerir_sistema");
  const chaveConvite = useRef<{ email: string; chave: string } | null>(null);
  const [equipe, setEquipe] = useState<Membro[] | null>(null);
  const [membro, setMembro] = useState<Membro | null>(null);
  const [aviso, setAviso] = useState("");
  const [novoCodigo, setNovoCodigo] = useState("");

  const carregarEquipe = useCallback(async () => {
    try {
      const registros = await operar<Membro[]>("/api/admin/equipe");
      const lista = Array.isArray(registros) ? registros : [];
      setEquipe(lista);
      setMembro(atual => lista.find(registro => registro.user_id === atual?.user_id) ?? null);
    } catch { setEquipe(null); }
  }, [operar]);

  useEffect(() => {
    if (podeGerir) void Promise.resolve().then(carregarEquipe);
  }, [podeGerir, carregarEquipe]);

  async function convidar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formulario = event.currentTarget;
    const email = String(new FormData(formulario).get("email") ?? "").trim().toLowerCase();
    const chave = chaveConvite.current?.email === email ? chaveConvite.current.chave : crypto.randomUUID();
    chaveConvite.current = { email, chave };
    setAviso("");
    try {
      const resposta = await operar<{ id: string; status: string; expira_em: string }>("/api/admin/equipe/convidar", { email, chave_idempotencia: chave });
      if (resposta?.status === "reservado") {
        setAviso("Vaga reservada. Tente novamente para concluir o envio.");
        return;
      }
      setAviso("Convite de moderador registrado.");
      formulario.reset();
      chaveConvite.current = null;
    } catch { /* O erro da operação aparece no console. */ }
  }

  async function atualizar(acao: string, corpo: unknown, mensagem: string) {
    if (!membro) return;
    setAviso("");
    try {
      await operar(`/api/admin/equipe/${encodeURIComponent(membro.user_id)}/${acao}`, corpo);
      setAviso(mensagem);
      await carregarEquipe();
    } catch { /* O erro da operação aparece no console. */ }
  }

  async function rotacionarCodigo() {
    if (!membro || !window.confirm("Invalidar o código persistente atual e emitir outro para esta conta?")) return;
    setAviso("");
    try {
      const resposta = await operar<{ codigo: string }>(`/api/admin/equipe/${encodeURIComponent(membro.user_id)}/rotacionar-codigo`, {});
      if (resposta?.codigo) setNovoCodigo(resposta.codigo);
      else setAviso("A operação não devolveu um novo código.");
    } catch { /* O erro da operação aparece no console. */ }
  }

  return <section className="space-y-5">
    {aviso && <p role="status">{aviso}</p>}
    {podeConvidar && <form onSubmit={event => void convidar(event)} className="space-y-3 rounded-cartao border border-borda p-5">
      <h2>Convidar moderador</h2>
      <p>O convite expira em sete dias. Vagas disponíveis são verificadas no envio.</p>
      <label className="block">E-mail da pessoa convidada<input name="email" type="email" autoComplete="off" maxLength={254} required className="mt-2 block min-h-12 w-full rounded-controle border border-borda px-3" /></label>
      <button disabled={ocupado} className="min-h-12 rounded-controle bg-acao px-4 text-sobre-acao">Enviar convite</button>
    </form>}
    {podeGerir && <section className="space-y-4 rounded-cartao border border-borda p-5">
      <h2>Gestão de administradores</h2>
      {!equipe ? <button disabled={ocupado} type="button" onClick={() => void carregarEquipe()} className="min-h-12 underline">Consultar equipe</button>
        : equipe.length === 0 ? <p>Nenhuma conta administrativa encontrada.</p>
          : <ul className="divide-y divide-borda">
              {equipe.map(registro => <li key={registro.user_id}>
                <button type="button" disabled={ocupado || Boolean(novoCodigo)} onClick={() => { setMembro(registro); setAviso(""); }} className="min-h-12 w-full text-left">
                  {registro.email || registro.user_id} · {catalogo.papeis[registro.papel]?.rotulo ?? registro.papel} · {registro.ativo ? "Ativo" : "Inativo"}
                </button>
              </li>)}
            </ul>}
      {membro && <div key={membro.user_id} className="space-y-4 border-t border-borda pt-4">
        <h3>{membro.email || membro.user_id}</h3>
        {novoCodigo ? <div className="space-y-3">
          <p>Compartilhe o novo código por um canal privado com a pessoa responsável pela conta. O Observatório o exibe uma única vez.</p>
          <p><code className="break-all select-all">{novoCodigo}</code></p>
          <button type="button" onClick={() => setNovoCodigo("")} className="min-h-12 rounded-controle border border-borda px-4">Ocultar código</button>
        </div> : membro.ativo && <>
          <form className="flex flex-wrap items-end gap-3" onSubmit={event => {
            event.preventDefault();
            const novoPapel = String(new FormData(event.currentTarget).get("papel") ?? "");
            if (novoPapel) void atualizar("papel", { papel: novoPapel }, "Papel atualizado.");
          }}>
            <label className="block">Novo papel<select name="papel" required defaultValue={membro.papel === "dev" ? "" : membro.papel} className="mt-2 block min-h-12 rounded-controle border border-borda px-3">
              <option value="">Selecione</option>
              {papeisEditaveis.map(([valor, descricao]) => <option key={valor} value={valor}>{descricao.rotulo}</option>)}
            </select></label>
            <button disabled={ocupado} className="min-h-12 rounded-controle border border-borda px-4">Alterar papel</button>
          </form>
          {membro.papel === "gestor" && <form className="flex flex-wrap items-end gap-3" onSubmit={event => {
            event.preventDefault();
            const cota = Number(new FormData(event.currentTarget).get("cota"));
            if (Number.isSafeInteger(cota) && cota >= 0) void atualizar("cota", { cota }, "Cota de moderadores atualizada.");
          }}>
            <label className="block">Nova cota de moderadores<input name="cota" type="number" required min={0} max={2147483647} className="mt-2 block min-h-12 rounded-controle border border-borda px-3" /></label>
            <button disabled={ocupado} className="min-h-12 rounded-controle border border-borda px-4">Salvar cota</button>
          </form>}
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={ocupado} onClick={() => void rotacionarCodigo()} className="min-h-12 rounded-controle border border-borda px-4">Emitir novo código persistente</button>
            <button type="button" disabled={ocupado} onClick={() => {
              if (window.confirm("Remover o autenticador desta conta e encerrar as sessões atuais? Ela precisará configurar um novo fator ao entrar.")) {
                void atualizar("recuperar-totp", {}, "Autenticador removido. A conta precisa configurar um novo fator.");
              }
            }} className="min-h-12 rounded-controle border border-borda px-4">Recuperar acesso com autenticador</button>
            <button type="button" disabled={ocupado} onClick={() => {
              if (window.confirm("Desativar as permissões administrativas desta conta?")) void atualizar("desativar", {}, "Acesso administrativo desativado.");
            }} className="min-h-12 rounded-controle border border-erro px-4 text-erro">Desativar acesso administrativo</button>
          </div>
        </>}
      </div>}
    </section>}
  </section>;
}
