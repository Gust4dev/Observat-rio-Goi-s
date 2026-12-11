import { lerEstadoSessaoAdmin } from "@/lib/admin/autorizacao";
import { mesmaOrigem } from "@/lib/seguranca/origem";

export async function POST(request: Request) {
  if (!mesmaOrigem(request)) return Response.json({ erro: { codigo: "origem_invalida" } }, { status: 403 });
  try {
    const { supabase, token } = await lerEstadoSessaoAdmin();
    if (token) {
      const { error } = await supabase.rpc("admin_revogar_sessao");
      if (error) throw error;
    }
    await supabase.auth.signOut({ scope: "local" });
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ erro: { codigo: "saida_admin_indisponivel" } }, { status: 503 });
  }
}
