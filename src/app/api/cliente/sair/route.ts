import { criarClienteSupabaseServidor } from "@/lib/supabase/server";
import { mesmaOrigem } from "@/lib/seguranca/origem";
import { respostaPrivada } from "@/lib/registro/http";

export async function POST(request: Request) {
  if (!mesmaOrigem(request)) return respostaPrivada({ erro: { codigo: "origem_invalida" } }, 403);
  try {
    const supabase = await criarClienteSupabaseServidor();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) return respostaPrivada({ erro: { codigo: "sessao_indisponivel" } }, 503);
    return respostaPrivada({ saiu: true });
  } catch {
    return respostaPrivada({ erro: { codigo: "sessao_indisponivel" } }, 503);
  }
}
