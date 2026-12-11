import "server-only";

import { pode, type CapacidadeAdmin, type PapelAdmin } from "@/lib/seguranca/permissoes";
import { criarClienteSupabaseServidor } from "@/lib/supabase/server";

export type EstadoSessaoAdmin = {
  user_id?: string;
  session_id?: string;
  papel?: PapelAdmin;
  fator?: "totp" | "codigo" | null;
  autorizado: boolean;
  desafio_pendente?: boolean;
  bloqueado_ate?: string | null;
};

export class FalhaAutorizacaoAdmin extends Error {
  constructor(readonly status: 400 | 401 | 403 | 409 | 428 | 503, readonly codigo: string) {
    super(codigo);
  }
}

export async function lerEstadoSessaoAdmin(): Promise<{
  supabase: Awaited<ReturnType<typeof criarClienteSupabaseServidor>>;
  token: string | null;
  estado: EstadoSessaoAdmin;
}> {
  const supabase = await criarClienteSupabaseServidor();
  const [{ data: usuario, error: erroUsuario }, { data: sessao, error: erroSessao }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.getSession(),
  ]);
  if (erroUsuario || erroSessao || !usuario.user || !sessao.session?.access_token) {
    return { supabase, token: null, estado: { autorizado: false } };
  }
  const { data, error } = await supabase.rpc("admin_estado_sessao");
  if (error || !data || typeof data !== "object") {
    throw new FalhaAutorizacaoAdmin(503, "estado_admin_indisponivel");
  }
  const estado = data as EstadoSessaoAdmin;
  if (estado.user_id !== usuario.user.id || !estado.session_id) {
    return { supabase, token: sessao.session.access_token, estado: { autorizado: false } };
  }
  return { supabase, token: sessao.session.access_token, estado };
}

export async function exigirAdmin(capacidade?: CapacidadeAdmin) {
  const contexto = await lerEstadoSessaoAdmin();
  if (!contexto.token) throw new FalhaAutorizacaoAdmin(401, "autenticacao_necessaria");
  exigirSessaoBase(contexto.estado);

  const { data, error } = await contexto.supabase.rpc("admin_contabilizar_requisicao");
  if (error || !data || typeof data !== "object") {
    throw new FalhaAutorizacaoAdmin(503, "estado_admin_indisponivel");
  }
  const estado = data as EstadoSessaoAdmin;
  exigirSessaoBase(estado);
  if (capacidade && (!estado.papel || !pode(estado.papel, capacidade))) {
    throw new FalhaAutorizacaoAdmin(403, "permissao_insuficiente");
  }
  return { ...contexto, estado };
}

export function exigirSessaoBase(estado: EstadoSessaoAdmin) {
  if (estado.bloqueado_ate && Date.parse(estado.bloqueado_ate) > Date.now()) {
    throw new FalhaAutorizacaoAdmin(403, "acesso_admin_bloqueado");
  }
  if (!estado.papel || !estado.user_id || !estado.session_id) {
    throw new FalhaAutorizacaoAdmin(403, "administrador_inativo");
  }
  if (estado.desafio_pendente) throw new FalhaAutorizacaoAdmin(428, "desafio_admin_pendente");
  if (!estado.fator || !estado.autorizado) throw new FalhaAutorizacaoAdmin(428, "fator_admin_necessario");
}

export function respostaErroAutorizacaoAdmin(erro: unknown) {
  if (erro instanceof FalhaAutorizacaoAdmin) {
    return Response.json({ erro: { codigo: erro.codigo } }, {
      status: erro.status,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
    });
  }
  return Response.json({ erro: { codigo: "operacao_admin_indisponivel" } }, {
    status: 503,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}
