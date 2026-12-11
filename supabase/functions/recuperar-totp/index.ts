import { createClient } from "npm:@supabase/supabase-js@2";
import { atenderRecuperacaoTotp, recuperarTotp } from "./recuperacao.ts";

Deno.serve((request: Request) => atenderRecuperacaoTotp(request, async (token, usuarioId) => {
  const url = Deno.env.get("SUPABASE_URL");
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publicKey || !serviceKey) return 503;
  const auth = { autoRefreshToken: false, persistSession: false };

  const userClient = createClient(url, publicKey, { auth, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user }, error: authError } = await userClient.auth.getUser(token);
  if (authError || !user) return 401;
  const { data: estado, error } = await userClient.rpc("admin_contabilizar_requisicao");
  if (error || estado?.user_id !== user.id || estado?.autorizado !== true) return 403;
  const { data: podeGerir, error: erroCapacidade } = await userClient.rpc("admin_pode", {
    p_capacidade: "gerir_sistema",
  });
  if (erroCapacidade || podeGerir !== true) return 403;

  const service = createClient(url, serviceKey, { auth });
  return recuperarTotp(usuarioId, {
    iniciar: usuario => userClient.rpc("admin_iniciar_recuperacao_totp", { p_usuario_id: usuario }),
    excluir: (usuario, fator) => service.auth.admin.mfa.deleteFactor({ id: fator, userId: usuario }),
    finalizar: (usuario, fator) => service.rpc("admin_finalizar_recuperacao_totp", {
      p_usuario_id: usuario, p_fator_id: fator,
    }),
  });
}));
