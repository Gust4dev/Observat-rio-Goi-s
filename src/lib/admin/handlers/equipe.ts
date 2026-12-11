import "server-only";

import { z } from "zod";
import { exigirAdmin, FalhaAutorizacaoAdmin, respostaErroAutorizacaoAdmin } from "@/lib/admin/autorizacao";
import { jsonAdmin } from "@/lib/admin/rest";
import { mesmaOrigem } from "@/lib/seguranca/origem";

const uuid = z.uuid();
const chave = z.uuid();

async function corpoJson(request: Request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) throw new FalhaAutorizacaoAdmin(400, "entrada_invalida");
  const tamanho = request.headers.get("content-length");
  if (tamanho && (!/^\d+$/.test(tamanho) || Number(tamanho) > 8000)) throw new FalhaAutorizacaoAdmin(400, "entrada_invalida");
  if (!request.body) throw new FalhaAutorizacaoAdmin(400, "entrada_invalida");
  const leitor = request.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await leitor.read();
      if (done) break;
      total += value.byteLength;
      if (total > 8000) {
        await leitor.cancel();
        throw new FalhaAutorizacaoAdmin(400, "entrada_invalida");
      }
      partes.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const parte of partes) { bytes.set(parte, offset); offset += parte.byteLength; }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
  } catch (error) {
    if (error instanceof FalhaAutorizacaoAdmin) throw error;
    throw new FalhaAutorizacaoAdmin(400, "entrada_invalida");
  } finally {
    leitor.releaseLock();
  }
}

export async function handleEquipe(request: Request, action: string, rawId?: string) {
  try {
    if (request.method === "GET" && action === "listar") {
      const { supabase } = await exigirAdmin("convidar_moderador");
      const { data, error } = await supabase.rpc("admin_listar_equipe");
      if (error) throw new FalhaAutorizacaoAdmin(503, "equipe_indisponivel");
      return jsonAdmin(data);
    }

    if (request.method !== "POST" || !mesmaOrigem(request)) throw new FalhaAutorizacaoAdmin(403, "origem_invalida");
    const { supabase } = await exigirAdmin(action === "convidar" ? "convidar_moderador" : "gerir_sistema");
    const body = await corpoJson(request);

    if (action === "convidar") {
      const dados = z.strictObject({ email: z.string().trim().email().max(320), chave_idempotencia: chave }).parse(body);
      const { data: reserva, error: erroReserva } = await supabase.rpc("admin_reservar_convite", {
        p_email: dados.email.toLowerCase(), p_idempotency_key: dados.chave_idempotencia,
      });
      if (erroReserva) throw new FalhaAutorizacaoAdmin(
        erroReserva.code === "23505" || erroReserva.code === "23514" ? 409 : 503,
        "convite_indisponivel",
      );
      const linha = z.array(z.object({ out_id: uuid, out_status: z.string(), out_expira_em: z.iso.datetime({ offset: true }) })).length(1).parse(reserva)[0];
      if (linha.out_status === "expirado" || linha.out_status === "cancelado") throw new FalhaAutorizacaoAdmin(409, "convite_encerrado");
      const { data: envio, error: erroEnvio } = await supabase.functions.invoke("convidar-admin", { body: { convite_id: linha.out_id } });
      if (erroEnvio) {
        throw new FalhaAutorizacaoAdmin(503, "convite_indisponivel");
      }
      const retorno = z.strictObject({ user_id: uuid, status: z.literal("enviado") }).safeParse(envio);
      if (!retorno.success) throw new FalhaAutorizacaoAdmin(503, "convite_indisponivel");
      return jsonAdmin({ id: linha.out_id, status: retorno.data.status, expira_em: linha.out_expira_em });
    }

    const id = uuid.parse(rawId);
    if (action === "papel") {
      const dados = z.strictObject({ papel: z.enum(["consulta_dados", "moderador", "gestor"]) }).parse(body);
      const { error } = await supabase.rpc("admin_alterar_papel", { p_user_id: id, p_papel: dados.papel });
      if (error) throw new FalhaAutorizacaoAdmin(503, "alteracao_indisponivel");
      return jsonAdmin({ ok: true });
    }
    if (action === "desativar") {
      z.strictObject({}).parse(body);
      const { error } = await supabase.rpc("admin_desativar", { p_user_id: id });
      if (error) throw new FalhaAutorizacaoAdmin(503, "desativacao_indisponivel");
      return jsonAdmin({ ok: true });
    }
    if (action === "cota") {
      const dados = z.strictObject({ cota: z.number().int().min(0).max(2147483647) }).parse(body);
      const { error } = await supabase.rpc("admin_ajustar_cota_gestor", { p_gestor_id: id, p_max_moderadores: dados.cota });
      if (error) throw new FalhaAutorizacaoAdmin(503, "cota_indisponivel");
      return jsonAdmin({ ok: true });
    }
    if (action === "rotacionar-codigo") {
      z.strictObject({}).parse(body);
      const { data, error } = await supabase.rpc("admin_rotacionar_codigo", { p_usuario_id: id });
      if (error || typeof data !== "string") throw new FalhaAutorizacaoAdmin(503, "rotacao_indisponivel");
      return jsonAdmin({ codigo: data });
    }
    if (action === "recuperar-totp") {
      z.strictObject({}).parse(body);
      const { data, error } = await supabase.functions.invoke("recuperar-totp", { body: { usuario_id: id } });
      if (error || !z.strictObject({ ok: z.literal(true) }).safeParse(data).success) {
        throw new FalhaAutorizacaoAdmin(503, "recuperacao_totp_indisponivel");
      }
      return jsonAdmin({ ok: true });
    }
    return jsonAdmin({ erro: { codigo: "operacao_admin_nao_disponivel" } }, 404);
  } catch (erro) {
    if (erro instanceof z.ZodError) return jsonAdmin({ erro: { codigo: "entrada_invalida" } }, 400);
    return respostaErroAutorizacaoAdmin(erro);
  }
}
