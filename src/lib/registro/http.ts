import "server-only";
import { z, type ZodType } from "zod";
import { ErroRegistro, respostaErro } from "./erros";
import type { configServidor } from "./servidor";
import { resolveSupabaseKeys, supabaseApiHeaders } from "../supabase-keys.mjs";

type Operacao = "registrar" | "acompanhar" | "excluir" | "foto";
export type ConfigRegistro = ReturnType<typeof configServidor>;
const MAX_CORPO_BYTES = 24 * 1024;
const headersPrivados = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };

export function respostaPrivada(dados: unknown, status = 200) { return Response.json(dados, { status, headers: headersPrivados }); }

/** Nenhum texto de entrada, header, endereço ou segredo é incluído no log. */
export function falhaHttp(erro: unknown, operacao: Operacao, etapa?: string) {
  if (!(erro instanceof ErroRegistro) || erro.codigo === "indisponivel") {
    console.error(JSON.stringify({ evento: "falha_operacao", operacao, ...(etapa ? { etapa } : {}), codigo: erro instanceof ErroRegistro ? erro.codigo : "inesperado", requisicao: crypto.randomUUID() }));
  }
  const r = respostaErro(erro); r.headers.set("Referrer-Policy", "no-referrer"); return r;
}

export async function entradaHttp<T>(request: Request, schema: ZodType<T>): Promise<T> {
  const url = new URL(request.url);
  if (url.search) throw new ErroRegistro("entrada_invalida");
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") throw new ErroRegistro("corpo_invalido");
  const tamanho = request.headers.get("content-length");
  if (tamanho && (!/^\d+$/.test(tamanho) || Number(tamanho) > MAX_CORPO_BYTES)) throw new ErroRegistro("corpo_grande");
  if (!request.body) throw new ErroRegistro("corpo_invalido");
  const leitor = request.body.getReader(); const partes: Uint8Array[] = []; let total = 0;
  try {
    while (true) {
      const { value, done } = await leitor.read(); if (done) break;
      total += value.byteLength;
      if (total > MAX_CORPO_BYTES) { await leitor.cancel(); throw new ErroRegistro("corpo_grande"); }
      partes.push(value);
    }
  } catch (erro) { if (erro instanceof ErroRegistro) throw erro; throw new ErroRegistro("corpo_invalido"); }
  finally { leitor.releaseLock(); }
  let corpo: unknown;
  try {
    const bytes = new Uint8Array(total); let offset = 0;
    for (const parte of partes) { bytes.set(parte, offset); offset += parte.byteLength; }
    corpo = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch { throw new ErroRegistro("corpo_invalido"); }
  const resultado = schema.safeParse(corpo);
  if (!resultado.success) throw new ErroRegistro("entrada_invalida");
  return resultado.data;
}

export async function resolverReferencia(recurso: "municipios" | "categorias", slug: string, config: ConfigRegistro): Promise<number> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new ErroRegistro("entrada_invalida");
  const chavePublica = resolveSupabaseKeys(process.env).publicKey;
  if (!chavePublica) throw new ErroRegistro("indisponivel");
  const query = new URLSearchParams({ select: "id,slug", slug: `eq.${slug}`, limit: "1" });
  let r: Response;
  try { r = await fetch(`${config.base}/rest/v1/${recurso}?${query}`, { cache: "no-store", headers: { ...supabaseApiHeaders(chavePublica), Accept: "application/json" }, signal: AbortSignal.timeout(8000) }); }
  catch { throw new ErroRegistro("indisponivel"); }
  if (!r.ok) throw new ErroRegistro("indisponivel");
  let corpo: unknown; try { corpo = await r.json(); } catch { throw new ErroRegistro("indisponivel"); }
  const resultado = z.array(z.object({ id: z.number().int().positive(), slug: z.literal(slug) })).max(1).safeParse(corpo);
  if (!resultado.success) throw new ErroRegistro("indisponivel");
  if (!resultado.data.length) throw new ErroRegistro("entrada_invalida");
  return resultado.data[0].id;
}
