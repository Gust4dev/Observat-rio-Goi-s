import { criarClienteSupabaseServidor } from "@/lib/supabase/server";
import { mesmaOrigem } from "@/lib/seguranca/origem";
import { respostaPrivada } from "@/lib/registro/http";

export async function DELETE(request: Request) {
  if (!mesmaOrigem(request)) return respostaPrivada({ erro: { codigo: "origem_invalida" } }, 403);
  try {
    const supabase = await criarClienteSupabaseServidor();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return respostaPrivada({ erro: { codigo: "autenticacao_necessaria" } }, 401);
    const { error } = await supabase.functions.invoke("excluir-conta", { method: "POST" });
    if (error) return respostaPrivada({ erro: { codigo: "exclusao_indisponivel" } }, 503);
    await supabase.auth.signOut({ scope: "local" });
    return respostaPrivada({ excluida: true });
  } catch {
    return respostaPrivada({ erro: { codigo: "exclusao_indisponivel" } }, 503);
  }
}
