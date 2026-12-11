import { lerEstadoSessaoAdmin, respostaErroAutorizacaoAdmin } from "@/lib/admin/autorizacao";

export async function GET() {
  try {
    const { estado, supabase, token } = await lerEstadoSessaoAdmin();
    if (token && estado.user_id && estado.papel && !estado.fator && !estado.bloqueado_ate) {
      const { data: fatores, error } = await supabase.auth.mfa.listFactors();
      if (error) throw error;
      if (fatores.totp.some(fator => fator.status === "verified")) estado.fator = "totp";
    }
    return Response.json(estado, { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
  } catch (erro) {
    return respostaErroAutorizacaoAdmin(erro);
  }
}
