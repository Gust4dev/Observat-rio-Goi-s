import "server-only";

import { z } from "zod";
import { revalidateTag } from "next/cache";
import { exigirAdmin, FalhaAutorizacaoAdmin, respostaErroAutorizacaoAdmin } from "@/lib/admin/autorizacao";
import { jsonAdmin, postgrestAdmin, FalhaPostgrestAdmin } from "@/lib/admin/rest";
import { mesmaOrigem } from "@/lib/seguranca/origem";

const uuid = z.uuid();
const paginaInput = z.strictObject({ limite: z.coerce.number().int().min(1).max(100).default(50), cursor: z.string().max(512).optional(), moderacao: z.enum(["publicado", "removido"]).optional(), ordem: z.enum(["recentes", "antigos"]).default("recentes"), colecao: z.enum(["ocorrencias", "imagens", "atualizacoes", "denuncias", "respostas", "historico_moderacao"]).default("ocorrencias") });
const selecaoRelato = "id,protocolo,titulo,descricao,municipio_id,categoria_id,situacao,moderacao,publicado_em,criado_em,versao_admin";
const selecoesBrutas = {
  ocorrencias: "id,protocolo,municipio_id,categoria_id,titulo,descricao,situacao,moderacao,anonimo,verificado,criado_em,publicado_em,removido_em,atualizado_em,versao_admin,motivo_remocao_codigo,duplicata_de,gerado",
  imagens: "*",
  atualizacoes: "id::text,ocorrencia_id,tipo,situacao_nova,texto,evidencia,publica,admin_id,criado_em",
  denuncias: "id::text,ocorrencia_id,motivo,texto,status,criado_em,resolvido_em,resolvido_por,versao_admin",
  respostas: "id::text,ocorrencia_id,autor_vinculo,texto,status,criado_em,revisado_por,revisado_em,versao_admin",
  historico_moderacao: "id::text,ocorrencia_id,admin_id,acao,criado_em",
} as const;

async function jsonEntrada(req: Request) {
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new FalhaAutorizacaoAdmin(400, "entrada_invalida");
  }
  const texto = await req.text();
  if (texto.length > 12000) throw new FalhaAutorizacaoAdmin(400, "entrada_invalida");
  try { return JSON.parse(texto) as unknown; } catch { throw new FalhaAutorizacaoAdmin(400, "entrada_invalida"); }
}

function falhaPublica(erro: unknown) {
  if (erro instanceof FalhaAutorizacaoAdmin) return respostaErroAutorizacaoAdmin(erro);
  if (erro instanceof z.ZodError) return jsonAdmin({ erro: { codigo: "entrada_invalida" } }, 400);
  if (erro instanceof FalhaPostgrestAdmin) {
    return jsonAdmin({ erro: { codigo: erro.status === 401 ? "autenticacao_necessaria" : erro.status === 403 ? "permissao_insuficiente" : "operacao_admin_indisponivel" } }, erro.status);
  }
  return jsonAdmin({ erro: { codigo: "operacao_admin_indisponivel" } }, 503);
}

function lerCursor(cursor: string | undefined) {
  if (!cursor) return null;
  try {
    const bruto = Buffer.from(cursor, "base64url").toString("utf8");
    const valor = z.strictObject({ criado_em: z.iso.datetime({ offset: true }), id: z.string().regex(/^(?:[0-9]+|[0-9a-f-]{36})$/i) }).parse(JSON.parse(bruto));
    if (Buffer.from(JSON.stringify(valor)).toString("base64url") !== cursor) throw new Error();
    return valor;
  } catch { throw new FalhaAutorizacaoAdmin(400, "cursor_invalido"); }
}

async function listarRelatos(req: Request, capability: "ler_relatos_moderacao" | "ler_dados_brutos") {
  const ctx = await exigirAdmin(capability);
  const url = new URL(req.url);
  const query = paginaInput.parse(Object.fromEntries(url.searchParams));
  const anterior = lerCursor(query.cursor);
  const tabela = capability === "ler_dados_brutos" ? query.colecao : "ocorrencias";
  const crescente = query.ordem === "antigos";
  const comparacao = crescente ? "gt" : "lt";
  const sentido = crescente ? "asc" : "desc";
  const params = new URLSearchParams({ select: capability === "ler_dados_brutos" ? selecoesBrutas[tabela] : selecaoRelato, order: `criado_em.${sentido},id.${sentido}`, limit: String(query.limite + 1) });
  if (tabela === "ocorrencias" && query.moderacao) params.set("moderacao", `eq.${query.moderacao}`);
  if (anterior) params.set("or", `(criado_em.${comparacao}.${anterior.criado_em},and(criado_em.eq.${anterior.criado_em},id.${comparacao}.${anterior.id}))`);
  const resultado = z.array(z.object({ id: z.union([uuid, z.string().regex(/^[0-9]+$/)]), criado_em: z.iso.datetime({ offset: true }) }).passthrough()).max(101)
    .parse(await postgrestAdmin(ctx.token!, `/${tabela}?${params}`));
  const temMais = resultado.length > query.limite;
  const itens = resultado.slice(0, query.limite);
  const ultimo = itens.at(-1);
  const proximo_cursor = temMais && ultimo
    ? Buffer.from(JSON.stringify({ criado_em: ultimo.criado_em, id: ultimo.id })).toString("base64url")
    : null;
  return jsonAdmin({ colecao: tabela, itens, proximo_cursor });
}

async function obterDetalhe(id: string) {
  const ctx = await exigirAdmin("ler_relatos_moderacao");
  const params = new URLSearchParams({ select: selecaoRelato, id: `eq.${uuid.parse(id)}`, limit: "1" });
  const result = z.array(z.object({ id: uuid }).passthrough()).max(1).parse(await postgrestAdmin(ctx.token!, `/ocorrencias?${params}`));
  if (!result[0]) return jsonAdmin({ erro: { codigo: "relato_nao_encontrado" } }, 404);
  return jsonAdmin(result[0]);
}

export async function handleAdmin(req: Request, action: string, rawId?: string) {
  try {
    if (req.method === "GET" && action === "fila") return await listarRelatos(req, "ler_relatos_moderacao");
    if (req.method === "GET" && action === "dados") return await listarRelatos(req, "ler_dados_brutos");
    if (req.method === "GET" && action === "detalhe" && rawId) return await obterDetalhe(rawId);
    if (req.method === "GET" && action === "contato" && rawId) {
      const id = uuid.parse(rawId);
      const { supabase } = await exigirAdmin("ler_contatos");
      const { data, error } = await supabase.rpc("admin_consultar_contato", { p_id: id });
      if (error) throw new FalhaAutorizacaoAdmin(503, "consulta_contato_indisponivel");
      return jsonAdmin(data);
    }
    if (req.method === "POST" && (action === "comentario" || action === "remover-falso") && rawId) {
      if (!mesmaOrigem(req)) throw new FalhaAutorizacaoAdmin(403, "origem_invalida");
      const id = uuid.parse(rawId);
      const { supabase } = await exigirAdmin(action === "comentario" ? "comentar_relato" : "remover_relato_falso");
      const corpo = await jsonEntrada(req);
      if (action === "comentario") {
        const dados = z.strictObject({ texto: z.string().trim().min(1).max(4000) }).parse(corpo);
        const { data, error } = await supabase.rpc("admin_comentar_relato", { p_id: id, p_texto: dados.texto });
        if (error) throw new FalhaAutorizacaoAdmin(503, "comentario_indisponivel");
        revalidateTag("problemas", { expire: 0 });
        revalidateTag(`problema:${id}`, { expire: 0 });
        return jsonAdmin({ id: data });
      }
      const dados = z.strictObject({ motivo: z.string().trim().min(1).max(1000) }).parse(corpo);
      const { error } = await supabase.rpc("admin_remover_relato_falso", { p_id: id, p_motivo: dados.motivo });
      if (error) throw new FalhaAutorizacaoAdmin(503, "remocao_indisponivel");
      for (const tag of ["problemas", "municipios", "indicadores"]) revalidateTag(tag, { expire: 0 });
      revalidateTag(`problema:${id}`, { expire: 0 });
      return jsonAdmin({ ok: true });
    }
    return jsonAdmin({ erro: { codigo: "operacao_admin_nao_disponivel" } }, 404);
  } catch (erro) {
    return falhaPublica(erro);
  }
}
