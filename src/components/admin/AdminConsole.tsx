"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import catalogo from "@/lib/seguranca/papeis.json";
import { capacidadesDoPapel, type PapelAdmin } from "@/lib/seguranca/permissoes";
import { AcoesRelatoAdmin } from "./AcoesRelatoAdmin";
import { AdminApiError, adminRequest } from "./admin-api";
import { FatorAdmin, type EstadoSessaoAdmin } from "./FatorAdmin";
import { EquipeAdmin } from "./EquipeAdmin";
import { navegacaoAdmin } from "./navegacao";

type Item = Record<string, unknown>;
type Pagina = { itens: Item[]; proximo_cursor: string | null };
type Contato = { email?: string | null; telefone?: string | null; nome?: string | null; metodos?: string[] | null; contato_relato?: { telefone?: string | null; nome?: string | null } | null };

const colecoesBrutas = [
  ["ocorrencias", "Relatos"],
  ["imagens", "Imagens"],
  ["atualizacoes", "Atualizações"],
  ["denuncias", "Denúncias"],
  ["respostas", "Respostas"],
  ["historico_moderacao", "Histórico de moderação"],
] as const;

type ColecaoBruta = (typeof colecoesBrutas)[number][0];

function mensagemErro(erro: unknown) {
  return erro instanceof Error ? erro.message : "Não foi possível concluir a operação.";
}

function campo(item: Item, nome: string) {
  return typeof item[nome] === "string" ? item[nome] : "";
}

function rotaPagina(colecao: ColecaoBruta | null, cursor: string | null) {
  const params = new URLSearchParams({ limite: "50" });
  if (colecao) params.set("colecao", colecao);
  else {
    params.set("ordem", "recentes");
    params.set("moderacao", "publicado");
  }
  if (cursor) params.set("cursor", cursor);
  return `/api/admin/${colecao ? "dados" : "fila"}?${params}`;
}

export default function AdminConsole() {
  const router = useRouter();
  const [sessao, setSessao] = useState<EstadoSessaoAdmin | null>(null);
  const [verificando, setVerificando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [brutos, setBrutos] = useState(false);
  const [colecao, setColecao] = useState<ColecaoBruta>("ocorrencias");
  const [equipe, setEquipe] = useState(false);
  const [cursores, setCursores] = useState<readonly (string | null)[]>([null]);
  const [pagina, setPagina] = useState<Pagina | null>(null);
  const [selecionado, setSelecionado] = useState<Item | null>(null);
  const [contato, setContato] = useState<Contato | null | undefined>(undefined);
  const [atualizacao, setAtualizacao] = useState(0);
  const [leituraPausada, setLeituraPausada] = useState(false);

  const carregarSessao = useCallback(async () => {
    setVerificando(true);
    setPagina(null);
    setSelecionado(null);
    setContato(undefined);
    setEquipe(false);
    try { setSessao(await adminRequest<EstadoSessaoAdmin>("/api/admin/sessao")); }
    catch (falha) {
      setSessao(null);
      if (!(falha instanceof AdminApiError && falha.status === 401)) setErro(mensagemErro(falha));
    } finally { setVerificando(false); }
  }, []);

  useEffect(() => { void Promise.resolve().then(carregarSessao); }, [carregarSessao]);

  const papel = sessao?.papel;
  const autorizado = !verificando && sessao?.autorizado === true && !sessao.desafio_pendente && !sessao.bloqueado_ate;
  const navegacao = navegacaoAdmin(papel);
  const lerFila = navegacao.relatos;
  const lerBrutos = navegacao.dadosBrutos;
  const lerContatos = navegacao.contatos;
  const acessarEquipe = navegacao.equipe;
  const mostrarEquipe = equipe && acessarEquipe;
  const dadosBrutos = lerBrutos && (brutos || !lerFila);
  const cursor = cursores.at(-1) ?? null;
  const rota = autorizado && !mostrarEquipe && (lerFila || lerBrutos) ? rotaPagina(dadosBrutos ? colecao : null, cursor) : null;

  useEffect(() => {
    if (!rota || leituraPausada) return;
    let ativo = true;
    void adminRequest<Pagina>(rota).then(dados => {
      if (!ativo) return;
      if (!dados || !Array.isArray(dados.itens)) throw new Error("Não foi possível ler a página administrativa.");
      setPagina(dados);
    }).catch(falha => {
      if (!ativo) return;
      setErro(mensagemErro(falha));
      if (falha instanceof AdminApiError && [401, 403, 428, 429].includes(falha.status)) {
        setLeituraPausada(true);
        void carregarSessao();
      }
    });
    return () => { ativo = false; };
  }, [rota, leituraPausada, atualizacao, carregarSessao]);

  function mudarPagina(destino: readonly (string | null)[]) {
    setErro("");
    setPagina(null);
    setSelecionado(null);
    setContato(undefined);
    setCursores(destino);
    setLeituraPausada(false);
  }

  const operar = useCallback(async function <T>(caminho: string, corpo?: unknown): Promise<T> {
    setOcupado(true);
    setErro("");
    setAviso("");
    try { return await adminRequest<T>(caminho, corpo); }
    catch (falha) {
      setErro(mensagemErro(falha));
      if (falha instanceof AdminApiError && [401, 403, 428, 429].includes(falha.status)) {
        setLeituraPausada(true);
        await carregarSessao();
      }
      throw falha;
    } finally { setOcupado(false); }
  }, [carregarSessao]);

  async function sair() {
    try {
      await operar("/api/admin/sair", {});
      router.replace("/");
    } catch { /* O aviso da operação é mostrado no console. */ }
  }

  const id = selecionado && (!dadosBrutos || colecao === "ocorrencias") ? campo(selecionado, "id") : "";
  const relato = `/api/admin/ocorrencias/${encodeURIComponent(id)}`;
  const temPapel = capacidadesDoPapel(papel).length > 0;

  return <section className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><h1>Administração</h1>{temPapel && <p className="mt-2 text-texto-suave">{catalogo.papeis[papel as PapelAdmin].rotulo}</p>}</div>
      {sessao?.user_id && <button type="button" disabled={ocupado} onClick={() => void sair()} className="min-h-12 rounded-controle border border-borda px-4">Encerrar sessão</button>}
    </header>

    {erro && <p role="alert" className="rounded-controle border border-erro p-4">{erro}</p>}
    {aviso && <p role="status" className="rounded-controle border border-borda p-4">{aviso}</p>}
    {verificando ? <p role="status">Verificando sessão administrativa…</p>
      : !temPapel ? <div className="space-y-3">
          <p>{sessao?.user_id ? "Esta conta não possui acesso administrativo." : "Entre com sua conta administrativa para acessar o console."}</p>
          <Link href="/entrar?next=/admin" className="inline-flex min-h-12 items-center rounded-controle bg-acao px-4 text-sobre-acao">Entrar</Link>
          <button type="button" onClick={() => void carregarSessao()} className="ml-3 min-h-12 underline">Verificar novamente</button>
        </div>
        : sessao?.bloqueado_ate ? <div className="rounded-cartao border border-borda p-5">
            <p role="alert">As operações administrativas estão bloqueadas até {new Date(sessao.bloqueado_ate).toLocaleString("pt-BR")}.</p>
            <Link href="/" className="mt-3 inline-block underline">Voltar ao site público</Link>
          </div>
          : sessao && !autorizado ? <FatorAdmin sessao={sessao} aoConfirmar={async () => {
              setErro("");
              setLeituraPausada(false);
              await carregarSessao();
            }} />
            : autorizado && <div className="space-y-4">
                {(lerFila && lerBrutos || acessarEquipe) && <div role="group" aria-label="Área administrativa" className="flex flex-wrap gap-3">
                  {lerFila && <button type="button" aria-pressed={!mostrarEquipe && !dadosBrutos} disabled={ocupado || !mostrarEquipe && !dadosBrutos} onClick={() => { setEquipe(false); setBrutos(false); mudarPagina([null]); }} className="min-h-12 rounded-controle border border-borda px-4">Relatos para moderação</button>}
                  {lerBrutos && <button type="button" aria-pressed={!mostrarEquipe && dadosBrutos} disabled={ocupado || !mostrarEquipe && dadosBrutos} onClick={() => { setEquipe(false); setBrutos(true); mudarPagina([null]); }} className="min-h-12 rounded-controle border border-borda px-4">Dados brutos</button>}
                  {acessarEquipe && <button type="button" aria-pressed={mostrarEquipe} disabled={ocupado || mostrarEquipe} onClick={() => { setEquipe(true); mudarPagina([null]); }} className="min-h-12 rounded-controle border border-borda px-4">Equipe</button>}
                </div>}
                {mostrarEquipe ? <EquipeAdmin papel={papel} ocupado={ocupado} operar={operar} /> : rota && <>
                <h2>{dadosBrutos ? "Dados brutos" : "Relatos para moderação"}</h2>
                {dadosBrutos && <label className="block">
                  Coleção
                  <select value={colecao} disabled={ocupado} onChange={event => {
                    const destino = colecoesBrutas.find(([valor]) => valor === event.target.value);
                    if (!destino) return;
                    setColecao(destino[0]);
                    mudarPagina([null]);
                  }} className="mt-2 block min-h-12 rounded-controle border border-borda px-3">
                    {colecoesBrutas.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
                  </select>
                </label>}
                {!pagina ? erro || leituraPausada ? (
                  <button type="button" onClick={() => { setErro(""); setLeituraPausada(false); setAtualizacao(valor => valor + 1); }} className="min-h-12 underline">Tentar novamente</button>
                ) : <p role="status">Carregando…</p> : pagina.itens.length === 0 ? <p>Nenhum registro encontrado.</p> : <ul className="divide-y divide-borda rounded-cartao border border-borda">
                  {pagina.itens.map((item, indice) => <li key={campo(item, "id") || indice}>
                    <button type="button" disabled={ocupado} onClick={() => { setSelecionado(item); setContato(undefined); setAviso(""); setErro(""); }} className="w-full px-4 py-3 text-left">
                      <strong>{campo(item, "titulo") || campo(item, "protocolo") || `Registro ${indice + 1}`}</strong>
                      {campo(item, "moderacao") && <span className="ml-3 text-sm text-texto-suave">{campo(item, "moderacao")}</span>}
                    </button>
                  </li>)}
                </ul>}
                {pagina && <nav className="flex flex-wrap gap-3" aria-label="Paginação">
                  {cursores.length > 1 && <button type="button" disabled={ocupado} onClick={() => mudarPagina(cursores.slice(0, -1))} className="min-h-12 rounded-controle border border-borda px-4">Anterior</button>}
                  {pagina.proximo_cursor && <button type="button" disabled={ocupado} onClick={() => mudarPagina([...cursores, pagina.proximo_cursor])} className="min-h-12 rounded-controle border border-borda px-4">Próxima</button>}
                </nav>}
                {selecionado && <article className="space-y-4 rounded-cartao border border-borda p-5">
                  <h3>{campo(selecionado, "titulo") || "Detalhes do registro"}</h3>
                  {dadosBrutos ? <pre className="overflow-auto whitespace-pre-wrap break-all">{JSON.stringify(selecionado, null, 2)}</pre> : <>
                    <p>{campo(selecionado, "protocolo")} {campo(selecionado, "municipio_nome")}</p>
                    <p className="whitespace-pre-wrap">{campo(selecionado, "descricao")}</p>
                    {id && campo(selecionado, "moderacao") === "publicado" && <Link href={`/problema/${encodeURIComponent(id)}`} className="underline">Abrir relato público</Link>}
                  </>}
                  {id && <AcoesRelatoAdmin key={id} papel={papel} moderacao={campo(selecionado, "moderacao")} ocupado={ocupado}
                    metodosConta={contato?.metodos ?? undefined}
                    consultarContato={async () => {
                      try { setContato(await operar<Contato | null>(relato + "/contato")); }
                      catch { setContato(undefined); }
                    }}
                    comentar={async texto => { await operar(relato + "/comentarios", { texto }); setAviso("Comentário publicado."); }}
                    remover={async motivo => {
                      await operar(relato + "/remover-falso", { motivo });
                      setSelecionado(null);
                      setContato(undefined);
                      setPagina(null);
                      setAtualizacao(valor => valor + 1);
                      setAviso("Relato removido da listagem pública.");
                    }}
                  />}
                  {lerContatos && contato !== undefined && <div role="status" className="space-y-2 border-t border-borda pt-4">
                    <h4>Contato privado</h4>
                    {contato ? <>
                      {contato.nome && <p>Nome de conta: {contato.nome}</p>}
                      {contato.email && <p>E-mail: {contato.email}</p>}
                      {contato.telefone && <p>Telefone: {contato.telefone}</p>}
                      {contato.contato_relato?.nome && <p>Nome informado no relato: {contato.contato_relato.nome}</p>}
                      {contato.contato_relato?.telefone && <p>Telefone informado no relato: {contato.contato_relato.telefone}</p>}
                    </> : <p>Nenhum contato registrado.</p>}
                  </div>}
                </article>}
                </>}
              </div>}
  </section>;
}
