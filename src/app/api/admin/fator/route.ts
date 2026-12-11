import { z } from "zod";
import { FalhaAutorizacaoAdmin, lerEstadoSessaoAdmin, respostaErroAutorizacaoAdmin } from "@/lib/admin/autorizacao";
import { mesmaOrigem } from "@/lib/seguranca/origem";
import { respostaPrivada } from "@/lib/registro/http";

const entrada = z.discriminatedUnion("acao", [
  z.strictObject({ acao: z.literal("ativar_codigo") }),
  z.strictObject({ acao: z.literal("verificar_codigo"), codigo: z.string().regex(/^[0-9a-f]{32}$/) }),
  z.strictObject({ acao: z.literal("iniciar_totp") }),
  z.strictObject({ acao: z.literal("verificar_totp"), fator_id: z.uuid().optional(), codigo: z.string().regex(/^\d{6,8}$/) }),
]);

async function lerEntradaLimitada(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new FalhaAutorizacaoAdmin(400, "entrada_invalida");
  }
  const tamanho = request.headers.get("content-length");
  if (tamanho && (!/^\d+$/.test(tamanho) || Number(tamanho) > 2048)) {
    throw new FalhaAutorizacaoAdmin(400, "entrada_invalida");
  }
  if (!request.body) throw new FalhaAutorizacaoAdmin(400, "entrada_invalida");
  const leitor = request.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await leitor.read();
      if (done) break;
      total += value.byteLength;
      if (total > 2048) {
        await leitor.cancel();
        throw new FalhaAutorizacaoAdmin(400, "entrada_invalida");
      }
      partes.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const parte of partes) { bytes.set(parte, offset); offset += parte.byteLength; }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
  } catch (erro) {
    if (erro instanceof FalhaAutorizacaoAdmin) throw erro;
    throw new FalhaAutorizacaoAdmin(400, "entrada_invalida");
  } finally {
    leitor.releaseLock();
  }
}

export async function POST(request: Request) {
  if (!mesmaOrigem(request)) return respostaPrivada({ erro: { codigo: "origem_invalida" } }, 403);
  try {
    const dados = entrada.safeParse(await lerEntradaLimitada(request));
    if (!dados.success) return respostaPrivada({ erro: { codigo: "entrada_invalida" } }, 400);
    const { supabase, token, estado } = await lerEstadoSessaoAdmin();
    if (!token) throw new FalhaAutorizacaoAdmin(401, "autenticacao_necessaria");
    if (!estado.user_id || !estado.session_id || !estado.papel) throw new FalhaAutorizacaoAdmin(403, "administrador_inativo");
    if (estado.bloqueado_ate && Date.parse(estado.bloqueado_ate) > Date.now()) throw new FalhaAutorizacaoAdmin(403, "acesso_admin_bloqueado");
    if (estado.desafio_pendente && dados.data.acao !== "verificar_codigo" && dados.data.acao !== "verificar_totp") {
      throw new FalhaAutorizacaoAdmin(428, "desafio_admin_pendente");
    }

    switch (dados.data.acao) {
      case "ativar_codigo": {
        if (estado.fator) throw new FalhaAutorizacaoAdmin(409, "fator_ja_configurado");
        const { data: factors, error: errorFactors } = await supabase.auth.mfa.listFactors();
        if (errorFactors) throw new FalhaAutorizacaoAdmin(503, "fator_indisponivel");
        for (const fator of factors.all.filter((item) => item.factor_type === "totp" && item.status === "unverified")) {
          const { error } = await supabase.auth.mfa.unenroll({ factorId: fator.id });
          if (error) throw new FalhaAutorizacaoAdmin(503, "fator_indisponivel");
        }
        const { data, error } = await supabase.rpc("admin_ativar_codigo");
        if (error || typeof data !== "string") throw new FalhaAutorizacaoAdmin(503, "fator_indisponivel");
        return respostaPrivada({ codigo: data });
      }
      case "verificar_codigo": {
        const { data, error } = await supabase.rpc("admin_verificar_codigo", { p_codigo: dados.data.codigo });
        if (error) throw new FalhaAutorizacaoAdmin(503, "fator_indisponivel");
        if (data !== true) throw new FalhaAutorizacaoAdmin(401, "fator_invalido");
        return respostaPrivada({ ok: true });
      }
      case "iniciar_totp": {
        if (estado.fator) throw new FalhaAutorizacaoAdmin(409, "fator_ja_configurado");
        const { data: factors, error: errorFactors } = await supabase.auth.mfa.listFactors();
        if (errorFactors || factors.all.some((item) => item.factor_type === "totp" && item.status === "verified")) {
          throw new FalhaAutorizacaoAdmin(409, "fator_ja_configurado");
        }
        for (const fator of factors.all.filter((item) => item.factor_type === "totp" && item.status === "unverified")) {
          const { error } = await supabase.auth.mfa.unenroll({ factorId: fator.id });
          if (error) throw new FalhaAutorizacaoAdmin(503, "fator_indisponivel");
        }
        const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Observatório Goiás" });
        if (error || !data.totp) throw new FalhaAutorizacaoAdmin(503, "fator_indisponivel");
        return respostaPrivada({ fator_id: data.id, qr_code: data.totp.qr_code, secret: data.totp.secret });
      }
      case "verificar_totp": {
        const fatorId = dados.data.fator_id;
        const { data: fatores, error: erroFatores } = await supabase.auth.mfa.listFactors();
        if (erroFatores) throw new FalhaAutorizacaoAdmin(503, "fator_indisponivel");
        const fator = fatores.all.find((item) => item.factor_type === "totp" && item.id === fatorId
          && (item.status === "verified" || item.status === "unverified"))
          ?? (!fatorId ? fatores.totp.find((item) => item.status === "verified") : undefined);
        if (!fator) throw new FalhaAutorizacaoAdmin(401, "fator_invalido");
        const { data: challenge, error: errorChallenge } = await supabase.auth.mfa.challenge({ factorId: fator.id });
        if (errorChallenge) throw new FalhaAutorizacaoAdmin(401, "fator_invalido");
        const { error: errorVerify } = await supabase.auth.mfa.verify({
          factorId: fator.id, challengeId: challenge.id, code: dados.data.codigo,
        });
        if (errorVerify) throw new FalhaAutorizacaoAdmin(401, "fator_invalido");
        const { data, error } = await supabase.rpc("admin_verificar_totp");
        if (error || data !== true) throw new FalhaAutorizacaoAdmin(401, "fator_invalido");
        return respostaPrivada({ ok: true });
      }
    }
  } catch (erro) {
    return respostaErroAutorizacaoAdmin(erro);
  }
}
