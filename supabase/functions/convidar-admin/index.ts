import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) => Response.json(body, {
  status,
  headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
});

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !publicKey || !serviceKey) return json({ error: "unavailable" }, 503);

  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const contentLength = request.headers.get("content-length");
  if (contentType !== "application/json" || (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > 1024))) {
    return json({ error: "invalid_request" }, 400);
  }
  let body: unknown;
  const reader = request.body?.getReader();
  if (!reader) return json({ error: "invalid_request" }, 400);
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 1024) {
        await reader.cancel();
        return json({ error: "invalid_request" }, 400);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
  } catch { return json({ error: "invalid_request" }, 400); }
  finally { reader.releaseLock(); }
  if (!body || typeof body !== "object" || !("convite_id" in body) || typeof body.convite_id !== "string"
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.convite_id)) {
    return json({ error: "invalid_request" }, 400);
  }

  const userClient = createClient(supabaseUrl, publicKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return json({ error: "unauthorized" }, 401);

  const { data: state, error: stateError } = await userClient.rpc("admin_estado_sessao");
  if (stateError || state?.user_id !== user.id || !state?.autorizado
      || (state?.bloqueado_ate && Date.parse(state.bloqueado_ate) > Date.now())) {
    return json({ error: "forbidden" }, 403);
  }
  const { data: counted, error: countError } = await userClient.rpc("admin_contabilizar_requisicao");
  if (countError || !counted?.autorizado || counted?.desafio_pendente ||
      (counted?.bloqueado_ate && Date.parse(counted.bloqueado_ate) > Date.now())) {
    return json({ error: "challenge_required" }, 428);
  }
  const { data: podeConvidar, error: erroCapacidade } = await userClient.rpc("admin_pode", {
    p_capacidade: "convidar_moderador",
  });
  if (erroCapacidade || podeConvidar !== true) return json({ error: "forbidden" }, 403);

  const service = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: convite, error: conviteError } = await service.from("admin_convites")
    .select("id,gestor_id,auth_user_id,email,status,expira_em")
    .eq("id", body.convite_id).eq("gestor_id", user.id).maybeSingle();
  if (conviteError || !convite || !["reservado", "enviado"].includes(convite.status) || Date.parse(convite.expira_em) <= Date.now()) {
    return json({ error: "invite_unavailable" }, 409);
  }
  if (convite.status === "enviado" && convite.auth_user_id) {
    return json({ user_id: convite.auth_user_id, status: "enviado" });
  }

  const siteUrl = Deno.env.get("SITE_URL");
  const redirectTo = siteUrl ? `${siteUrl.replace(/\/$/, "")}/auth/callback?next=/admin` : undefined;
  const { data: invited, error: inviteError } = await service.auth.admin.inviteUserByEmail(convite.email, {
    ...(redirectTo ? { redirectTo } : {}),
  });
  let invitedUser = invited.user;
  let existingUser = false;
  if (inviteError || !invitedUser) {
    for (let page = 1; page <= 10 && !invitedUser; page += 1) {
      const { data, error } = await service.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return json({ error: "invite_send_failed" }, 503);
      invitedUser = data.users.find((candidate) => candidate.email?.toLowerCase() === convite.email.toLowerCase()) ?? null;
      existingUser = !!invitedUser;
      if (data.users.length < 1000) break;
    }
  }
  if (!invitedUser) {
    await userClient.rpc("admin_cancelar_convite", { p_convite_id: convite.id });
    return json({ error: "invite_send_failed" }, 409);
  }
  if (existingUser) {
    const inviteeClient = createClient(supabaseUrl, publicKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error } = await inviteeClient.auth.signInWithOtp({
      email: convite.email,
      options: { shouldCreateUser: false, ...(redirectTo ? { emailRedirectTo: redirectTo } : {}) },
    });
    if (error) return json({ error: "invite_send_failed" }, 409);
  }

  const { error: finalizeError } = await userClient.rpc("admin_finalizar_convite", {
    p_convite_id: convite.id, p_auth_user_id: invitedUser.id,
  });
  if (finalizeError) return json({ error: "invite_finalize_failed" }, 503);
  return json({ user_id: invitedUser.id, status: "enviado" });
});
