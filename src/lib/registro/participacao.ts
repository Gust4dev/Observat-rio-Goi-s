import "server-only";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { ErroRegistro, respostaErro } from "./erros";
import { entradaHttp, respostaPrivada } from "./http";
import { bytea, hashSha256 } from "./seguranca";
import { configServidor, rpc } from "./servidor";
import { criarLoggerRequisicao } from "../observabilidade/logger";
import { supabaseApiHeaders } from "../supabase-keys.mjs";

type Operacao = "denunciar" | "resposta" | "afeta";
type Config = ReturnType<typeof configServidor>;

function texto(minimo: number, maximo: number) {
  return z.string().refine(v => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(v)
    && Array.from(v).every(c => { const p = c.codePointAt(0)!; return !(p >= 0xd800 && p <= 0xdfff) && !(p >= 0xfdd0 && p <= 0xfdef) && (p & 0xffff) < 0xfffe; }))
    .transform(v => v.trim().normalize("NFC").replace(/\r\n?/g, "\n"))
    .refine(v => Array.from(v).length >= minimo && Array.from(v).length <= maximo);
}

const comum = { ocorrencia_id: z.uuid() };
export const denunciaSchema = z.strictObject({ ...comum, motivo: z.enum(["dado_pessoal", "acusacao_sem_base", "ameaca", "conteudo_ilegal", "spam", "duplicado", "outro"]), texto: texto(1, 1000).optional() });
export const respostaSchema = z.strictObject({ ...comum, vinculo: texto(2, 120), contato: texto(3, 254), texto: texto(10, 4000) });
const afetaSchema = z.strictObject(comum);

async function preparar(operacao: Operacao) {
  const config = configServidor();
  const origem = hashSha256(`${operacao}:${crypto.randomUUID()}`);
  return { config, origem };
}

/** Allowlist fechada: este transporte não admite nomes nem endpoints vindos do cliente. */
async function registrar(funcao: "registrar_denuncia" | "registrar_resposta", parametros: Record<string, unknown>, config: Config) {
  let resposta: Response;
  try {
    resposta = await fetch(`${config.base}/rest/v1/rpc/${funcao}`, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(8000),
      headers: { ...supabaseApiHeaders(config.chave), "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(parametros),
    });
    if (!resposta.ok || !z.boolean().safeParse(await resposta.json()).success) throw new ErroRegistro("indisponivel");
  } catch { throw new ErroRegistro("indisponivel"); }
}

function falha(erro: unknown) {
  const resposta = respostaErro(erro);
  resposta.headers.set("Referrer-Policy", "no-referrer");
  return resposta;
}

function concluir(resposta: Response, logger: ReturnType<typeof criarLoggerRequisicao>, inicio: number) {
  resposta.headers.set("X-Request-Id", logger.requestId);
  logger.registrar(resposta.status >= 400 ? "requisicao.falhou" : "requisicao.concluida", { status: resposta.status, duracaoMs: performance.now() - inicio });
  return resposta;
}

export async function denunciar(request: Request) {
  const inicio = performance.now(); const logger = criarLoggerRequisicao(request);
  try {
    const entrada = await entradaHttp(request, denunciaSchema);
    const { config, origem } = await preparar("denunciar");
    await registrar("registrar_denuncia", { p_ocorrencia_id: entrada.ocorrencia_id, p_motivo: entrada.motivo, p_texto: entrada.texto ?? null, p_origem_hash: bytea(origem) }, config);
    return concluir(respostaPrivada({ confirmacao: "Envio recebido para revisão." }, 202), logger, inicio);
  } catch (erro) { return concluir(falha(erro), logger, inicio); }
}

export async function responder(request: Request) {
  const inicio = performance.now(); const logger = criarLoggerRequisicao(request);
  try {
    const entrada = await entradaHttp(request, respostaSchema);
    const { config, origem } = await preparar("resposta");
    // O RPC grava pendente; nenhum status ou decisão de publicação vem do navegador.
    await registrar("registrar_resposta", { p_ocorrencia_id: entrada.ocorrencia_id, p_vinculo: entrada.vinculo, p_contato: entrada.contato, p_texto: entrada.texto, p_origem_hash: bytea(origem) }, config);
    return concluir(respostaPrivada({ confirmacao: "Envio recebido para revisão." }, 202), logger, inicio);
  } catch (erro) { return concluir(falha(erro), logger, inicio); }
}

export async function confirmarAfeta(request: Request) {
  const inicio = performance.now(); const logger = criarLoggerRequisicao(request);
  try {
    const entrada = await entradaHttp(request, afetaSchema);
    const { config, origem } = await preparar("afeta");
    const chave = hashSha256(JSON.stringify(["confirmacao-v1", entrada.ocorrencia_id, origem, crypto.randomUUID()]));
    const inserida = await rpc("registrar_confirmacao", { p_ocorrencia_id: entrada.ocorrencia_id, p_chave_hash: bytea(chave) }, z.boolean(), config);
    if (inserida) revalidateTag(`problema:${entrada.ocorrencia_id}`, { expire: 0 });
    return concluir(respostaPrivada({ confirmacao: "Confirmação recebida.", nova_confirmacao: inserida }, 202), logger, inicio);
  } catch (erro) { return concluir(falha(erro), logger, inicio); }
}
