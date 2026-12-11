import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { configServidor, rpc } from "@/lib/registro/servidor";
import { respostaPrivada } from "@/lib/registro/http";
import { ErroRegistro, respostaErro } from "@/lib/registro/erros";
import { caminhoImagem } from "@/lib/registro/caminho-imagem.mjs";
import { MAX_IMAGEM, prepararImagem } from "@/lib/registro/imagem";
import { criarClienteSupabaseServidor } from "@/lib/supabase/server";
import { codigoElegibilidadeBanco } from "@/lib/auth/cliente";
import { supabaseApiHeaders } from "@/lib/supabase-keys.mjs";

import { mesmaOrigem } from "@/lib/seguranca/origem";

const MAX_REQUEST = MAX_IMAGEM + 16 * 1024;
const campos = z.object({ id: z.uuid(), ordem: z.coerce.number().int().min(1).max(3), contexto: z.string().trim().min(3).max(300).refine(v => !/[\u0000-\u001f\u007f]/.test(v)) }).strict();

export async function POST(request: Request) {
  if (!mesmaOrigem(request)) return respostaPrivada({ erro: { codigo: "origem_invalida" } }, 403);
  try {
    const url = new URL(request.url);
    if (url.search) throw new ErroRegistro("entrada_invalida");
    if (!request.headers.get("content-type")?.startsWith("multipart/form-data;")) throw new ErroRegistro("corpo_invalido");
    const tamanho = request.headers.get("content-length");
    if (tamanho && (!/^\d+$/.test(tamanho) || Number(tamanho) > MAX_REQUEST)) throw new ErroRegistro("corpo_grande");
    const supabase = await criarClienteSupabaseServidor();
    const { data: { user } } = await supabase.auth.getUser();
    const { data: { session } } = await supabase.auth.getSession();
    if (!user || !session?.access_token) throw new ErroRegistro("autenticacao_necessaria");
    const { data: codigo, error } = await supabase.rpc("elegibilidade_publicacao");
    if (error) throw new ErroRegistro("indisponivel");
    const elegibilidade = codigoElegibilidadeBanco(codigo);
    if (!elegibilidade.permitido) throw new ErroRegistro(elegibilidade.codigo);
    const config = { ...configServidor(), accessToken: session.access_token };
    if (!request.body) throw new ErroRegistro("corpo_invalido");
    const reader = request.body.getReader(); let total = 0; const chunks: Uint8Array[] = [];
    try { while (true) { const r = await reader.read(); if (r.done) break; total += r.value.length; if (total > MAX_REQUEST) { await reader.cancel(); throw new ErroRegistro("corpo_grande"); } chunks.push(r.value); } } finally { reader.releaseLock(); }
    let form: FormData;
    try { form = await new Request(request.url, { method: "POST", headers: { "content-type": request.headers.get("content-type")! }, body: Buffer.concat(chunks) }).formData(); } catch { throw new ErroRegistro("corpo_invalido"); }
    if ([...form.keys()].length !== 4 || ![...form.keys()].every(k => ["id", "ordem", "contexto", "foto"].includes(k))) throw new ErroRegistro("entrada_invalida");
    const entrada = campos.safeParse({ id: form.get("id"), ordem: form.get("ordem"), contexto: form.get("contexto") });
    const foto = form.get("foto");
    if (!entrada.success || !(foto instanceof File)) throw new ErroRegistro("entrada_invalida");
    if (!foto.size || foto.size > MAX_IMAGEM) throw new ErroRegistro("corpo_grande");
    const original = Buffer.from(await foto.arrayBuffer());
    const hashEntrada = createHash("sha256").update(original).digest("hex");
    const slot = { p_ocorrencia_id: entrada.data.id, p_ordem: entrada.data.ordem, p_hash_entrada: hashEntrada, p_contexto: entrada.data.contexto };
    const bytes = await prepararImagem(original, foto.type);
    const digest = createHash("sha256").update(bytes).digest("hex");
    const caminho = caminhoImagem(entrada.data.id.toLowerCase(), entrada.data.ordem, digest);
    const retry = await rpc("consultar_slot_imagem", { ...slot, p_caminho: caminho }, z.array(z.object({ out_id: z.uuid() })).max(1), config);
    if (retry.length) return respostaPrivada({ confirmacao: "Foto recebida.", ordem: entrada.data.ordem }, 201);
    const headers = { ...supabaseApiHeaders(config.chave), Authorization: `Bearer ${config.accessToken}` };
    const storage = `${config.base}/storage/v1/object/imagens-quarentena/${caminho}`;
    const upload = await fetch(storage, { method: "POST", headers: { ...headers, "Content-Type": "image/jpeg", "x-upsert": "false" }, body: new Uint8Array(bytes), cache: "no-store", signal: AbortSignal.timeout(15000) });
    // Storage retries may find the immutable object left by a lost response.
    if (!upload.ok && upload.status !== 409 && !(upload.status === 400 && (await upload.json().catch(() => ({}))).error === "Duplicate")) throw new ErroRegistro("indisponivel");
    await rpc("registrar_imagem", { ...slot, p_caminho: caminho, p_mime: "image/jpeg", p_tamanho: bytes.length }, z.uuid(), config);
    return respostaPrivada({ confirmacao: "Foto recebida.", ordem: entrada.data.ordem }, 201);
  } catch (erro) { return respostaErro(erro); }
}
