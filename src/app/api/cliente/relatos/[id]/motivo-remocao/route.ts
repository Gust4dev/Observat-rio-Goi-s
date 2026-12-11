import { z } from "zod";
import { criarClienteSupabaseServidor } from "@/lib/supabase/server";
import { respostaPrivada } from "@/lib/registro/http";

const uuid = z.uuid();

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const id = uuid.safeParse((await context.params).id);
  if (!id.success) return respostaPrivada({ erro: { codigo: "nao_encontrado" } }, 404);
  try {
    const supabase = await criarClienteSupabaseServidor();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return respostaPrivada({ erro: { codigo: "autenticacao_necessaria" } }, 401);
    const { data: motivo, error } = await supabase.rpc("cliente_motivo_remocao", { p_ocorrencia_id: id.data });
    if (error) return respostaPrivada({ erro: { codigo: "indisponivel" } }, 503);
    if (typeof motivo !== "string") return respostaPrivada({ erro: { codigo: "nao_encontrado" } }, 404);
    return respostaPrivada({ motivo });
  } catch {
    return respostaPrivada({ erro: { codigo: "indisponivel" } }, 503);
  }
}
