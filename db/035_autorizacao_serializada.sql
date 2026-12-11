-- A autorização administrativa é serializada com a revogação do papel/sessão.
-- Quando a operação também depende de um gestor/alvo, as linhas são travadas
-- por user_id ascendente para que operações recíprocas usem a mesma ordem.
create function interno.admin_exigir_capacidades_serializadas(
  p_capacidades text[],
  p_alvo_admin uuid default null
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_capacidades is null or coalesce(cardinality(p_capacidades), 0) = 0
     or not exists (
       select 1 from unnest(p_capacidades) as c(capacidade)
        where interno.admin_tem_capacidade(c.capacidade)
     )
  then raise exception 'sem permissão' using errcode = '42501'; end if;

  perform a.user_id
    from public.administradores a
   where a.user_id = auth.uid()
      or (p_alvo_admin is not null and a.user_id = p_alvo_admin)
   order by a.user_id
   for update;

  if not exists (
    select 1 from unnest(p_capacidades) as c(capacidade)
     where interno.admin_tem_capacidade(c.capacidade)
  )
  then raise exception 'sem permissão' using errcode = '42501'; end if;
end
$$;
revoke all on function interno.admin_exigir_capacidades_serializadas(text[], uuid)
  from public, anon, authenticated, service_role;

create or replace function public.admin_comentar_relato(p_id uuid, p_texto text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_texto text := nullif(btrim(p_texto), '');
begin
  perform interno.admin_exigir_capacidades_serializadas(array['comentar_relato']::text[]);
  if v_texto is null or char_length(v_texto) > 4000 then raise exception 'comentário inválido' using errcode = '22023'; end if;
  perform 1 from public.ocorrencias where id = p_id and moderacao = 'publicado' for update;
  if not found then raise exception 'relato não encontrado' using errcode = 'P0002'; end if;
  insert into public.comentarios_relato(ocorrencia_id, admin_id, texto)
    values (p_id, auth.uid(), v_texto) returning id into v_id;
  perform interno.registra_historico(p_id, 'comentario_admin', null, null, jsonb_build_object('comentario_id', v_id));
  return v_id;
end
$$;

create or replace function public.admin_consultar_contato(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_resultado jsonb;
begin
  perform interno.admin_exigir_capacidades_serializadas(array['ler_contatos']::text[]);
  select o.autor_user_id into v_user from public.ocorrencias o where o.id = p_id;
  if not found then raise exception 'relato não encontrado' using errcode = 'P0002'; end if;
  insert into public.auditoria_consulta_contato(admin_id, cliente_id, ocorrencia_id, session_id)
    values (auth.uid(), v_user, p_id, nullif(auth.jwt() ->> 'session_id', '')::uuid);
  select jsonb_build_object(
    'cliente_id', u.id,
    'email', u.email,
    'telefone', p.telefone,
    'nome', nullif(u.raw_user_meta_data ->> 'name', ''),
    'metodos', coalesce((select jsonb_agg(distinct i.provider order by i.provider) from auth.identities i where i.user_id = u.id), '[]'::jsonb),
    'criado_em', u.created_at,
    'contato_relato', (select jsonb_build_object('nome', c.nome, 'telefone', c.whatsapp)
                         from public.contatos_privados c where c.ocorrencia_id = p_id)
  ) into v_resultado
    from auth.users u
    left join public.perfis_clientes p on p.user_id = u.id
   where u.id = v_user;
  if v_resultado is null then
    v_resultado := jsonb_build_object(
      'cliente_id', null, 'email', null, 'telefone', null, 'nome', null,
      'metodos', '[]'::jsonb, 'criado_em', null,
      'contato_relato', (select jsonb_build_object('nome', c.nome, 'telefone', c.whatsapp)
                           from public.contatos_privados c where c.ocorrencia_id = p_id)
    );
  end if;
  return v_resultado;
end
$$;

create or replace function public.admin_reservar_convite(p_email text, p_idempotency_key uuid)
returns table(out_id uuid, out_status text, out_expira_em timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_gestor uuid := auth.uid();
  v_email text := lower(btrim(p_email));
  v_id uuid;
  v_status text;
  v_expira timestamptz;
  v_email_existente text;
  v_cota integer;
  v_ativos integer;
  v_pendentes integer;
begin
  perform interno.admin_exigir_capacidades_serializadas(array['convidar_moderador']::text[]);
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or p_idempotency_key is null then
    raise exception 'convite inválido' using errcode = '22023';
  end if;
  update public.admin_convites set status = 'expirado'
   where status in ('reservado', 'enviado') and expira_em <= now();
  select id, status, expira_em, email into v_id, v_status, v_expira, v_email_existente
    from public.admin_convites where gestor_id = v_gestor and idempotency_key = p_idempotency_key;
  if found then
    if v_email_existente is distinct from v_email then
      raise exception 'chave de idempotência reutilizada com e-mail diferente' using errcode = '23505';
    end if;
    return query select v_id, v_status, v_expira; return;
  end if;

  select id, status, expira_em into v_id, v_status, v_expira
    from public.admin_convites
   where gestor_id = v_gestor and email = v_email and status in ('reservado', 'enviado') and expira_em > now();
  if found then return query select v_id, v_status, v_expira; return; end if;

  if interno.papel_admin_atual() <> 'dev' then
    select coalesce((select c.max_moderadores from public.admin_cotas_gestor c where c.gestor_id = v_gestor), 5)
      into v_cota;
    select count(*)::integer into v_ativos from public.administradores a
      where a.gestor_id = v_gestor and a.ativo and a.papel = 'moderador';
    select count(*)::integer into v_pendentes from public.admin_convites i
      where i.gestor_id = v_gestor and i.status in ('reservado', 'enviado') and i.expira_em > now();
    if v_ativos + v_pendentes >= v_cota then raise exception 'cota de convites atingida' using errcode = '23514'; end if;
  end if;

  insert into public.admin_convites(gestor_id, email, idempotency_key)
    values (v_gestor, v_email, p_idempotency_key)
    returning id, status, expira_em into v_id, v_status, v_expira;
  perform interno.registra_historico(null, 'convite_reservado', null, null, jsonb_build_object('convite_id', v_id, 'email', v_email));
  return query select v_id, v_status, v_expira;
end
$$;

create or replace function public.admin_finalizar_convite(p_convite_id uuid, p_auth_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_convite public.admin_convites;
begin
  perform interno.admin_exigir_capacidades_serializadas(array['convidar_moderador']::text[]);
  select * into v_convite from public.admin_convites where id = p_convite_id for update;
  if not found or v_convite.gestor_id <> auth.uid() then
    raise exception 'convite indisponível' using errcode = '42501';
  end if;
  if v_convite.status = 'aceito' and v_convite.auth_user_id = p_auth_user_id then return; end if;
  if v_convite.status not in ('reservado', 'enviado') or v_convite.expira_em <= now() then
    raise exception 'convite indisponível' using errcode = '42501';
  end if;
  perform 1 from auth.users where id = p_auth_user_id for update;
  if not found then raise exception 'conta do convite não existe' using errcode = 'P0002'; end if;
  if not exists(select 1 from auth.users u where u.id = p_auth_user_id and lower(u.email) = v_convite.email) then
    raise exception 'conta do convite não corresponde ao e-mail' using errcode = '22023';
  end if;
  if v_convite.status = 'enviado' then
    if v_convite.auth_user_id is distinct from p_auth_user_id then raise exception 'convite já finalizado' using errcode = '23505'; end if;
    return;
  end if;
  if exists (select 1 from public.administradores a where a.user_id = p_auth_user_id) then
    raise exception 'conta já possui outra atribuição administrativa' using errcode = '23505';
  end if;
  update public.admin_convites set auth_user_id = p_auth_user_id, status = 'enviado' where id = p_convite_id;
  insert into public.administradores(user_id, papel, ativo, gestor_id, convite_pendente_id)
    values (p_auth_user_id, 'moderador', false, v_convite.gestor_id, p_convite_id);
  perform interno.registra_historico(null, 'convite_enviado', null, null, jsonb_build_object('convite_id', p_convite_id, 'admin_id', p_auth_user_id));
end
$$;

create or replace function public.admin_cancelar_convite(p_convite_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_convite public.admin_convites;
begin
  perform interno.admin_exigir_capacidades_serializadas(array['convidar_moderador', 'gerir_sistema']::text[]);
  select * into v_convite from public.admin_convites where id = p_convite_id for update;
  if not found then raise exception 'convite não encontrado' using errcode = 'P0002'; end if;
  if v_convite.gestor_id <> auth.uid() and not interno.admin_tem_capacidade('gerir_sistema') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if v_convite.status in ('reservado', 'enviado') then
    update public.admin_convites set status = 'cancelado' where id = p_convite_id;
    if v_convite.auth_user_id is not null then
      delete from public.administradores where user_id = v_convite.auth_user_id
        and convite_pendente_id = p_convite_id and not ativo;
    end if;
    perform interno.registra_historico(null, 'convite_cancelado', null, null, jsonb_build_object('convite_id', p_convite_id));
  end if;
end
$$;

create or replace function public.admin_ajustar_cota_gestor(p_gestor_id uuid, p_max_moderadores integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform interno.admin_exigir_capacidades_serializadas(array['gerir_sistema']::text[], p_gestor_id);
  if p_max_moderadores is null or p_max_moderadores < 0 then raise exception 'cota inválida' using errcode = '22023'; end if;
  perform 1 from public.administradores where user_id = p_gestor_id and ativo and papel = 'gestor' for update;
  if not found then raise exception 'gestor inexistente' using errcode = 'P0002'; end if;
  insert into public.admin_cotas_gestor(gestor_id, max_moderadores, atualizado_por)
    values (p_gestor_id, p_max_moderadores, auth.uid())
  on conflict (gestor_id) do update
    set max_moderadores = excluded.max_moderadores, atualizado_por = excluded.atualizado_por, atualizado_em = now();
  perform interno.registra_historico(null, 'cota_convite_alterada', null, null,
    jsonb_build_object('gestor_id', p_gestor_id, 'max_moderadores', p_max_moderadores));
end
$$;

create or replace function public.admin_alterar_papel(p_user_id uuid, p_papel text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_antes text;
begin
  perform interno.admin_exigir_capacidades_serializadas(array['gerir_sistema']::text[], p_user_id);
  if p_papel not in ('consulta_dados', 'moderador', 'gestor') then raise exception 'papel inválido' using errcode = '22023'; end if;
  select papel into v_antes from public.administradores where user_id = p_user_id for update;
  if not found then raise exception 'administrador não encontrado' using errcode = 'P0002'; end if;
  update public.administradores set papel = p_papel, gestor_id = case when p_papel = 'moderador' then gestor_id else null end
   where user_id = p_user_id;
  perform interno.registra_historico(null, 'papel_admin_alterado', null,
    jsonb_build_object('admin_id', p_user_id, 'papel', v_antes), jsonb_build_object('admin_id', p_user_id, 'papel', p_papel));
end
$$;

create or replace function public.admin_desativar(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_antes public.administradores;
begin
  perform interno.admin_exigir_capacidades_serializadas(array['gerir_sistema']::text[], p_user_id);
  select * into v_antes from public.administradores where user_id = p_user_id for update;
  if not found then raise exception 'administrador não encontrado' using errcode = 'P0002'; end if;
  if v_antes.convite_pendente_id is not null and not v_antes.ativo then
    update public.admin_convites set status = 'cancelado'
      where id = v_antes.convite_pendente_id and status in ('reservado', 'enviado');
    delete from public.administradores where user_id = p_user_id and convite_pendente_id = v_antes.convite_pendente_id;
  else
    update public.administradores set ativo = false where user_id = p_user_id;
  end if;
  perform interno.registra_historico(null, 'admin_desativado', null, to_jsonb(v_antes), null);
end
$$;

create or replace function public.admin_listar_equipe()
returns table(user_id uuid, email text, papel text, ativo boolean, gestor_id uuid, criado_em timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  perform interno.admin_exigir_capacidades_serializadas(array['convidar_moderador', 'gerir_sistema']::text[]);
  return query select a.user_id, u.email, a.papel::text, a.ativo, a.gestor_id, a.criado_em
    from public.administradores a join auth.users u on u.id = a.user_id
   where interno.admin_tem_capacidade('gerir_sistema') or a.gestor_id = auth.uid() or a.user_id = auth.uid()
   order by a.criado_em, a.user_id;
end
$$;

create or replace function public.admin_remover_relato_falso(p_id uuid, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_antes public.ocorrencias; v_depois public.ocorrencias; v_email text; v_motivo text := nullif(btrim(p_motivo), '');
begin
  perform interno.admin_exigir_capacidades_serializadas(array['remover_relato_falso']::text[]);
  if v_motivo is null or char_length(v_motivo) > 1000 then raise exception 'motivo obrigatório' using errcode = '22023'; end if;
  select * into v_antes from public.ocorrencias where id = p_id for update;
  if not found then raise exception 'relato não encontrado' using errcode = 'P0002'; end if;
  if v_antes.moderacao <> 'publicado' then raise exception 'relato indisponível' using errcode = '22023'; end if;
  select u.email into v_email from auth.users u where u.id = v_antes.autor_user_id;
  update public.ocorrencias set moderacao = 'removido', removido_em = clock_timestamp(), motivo_remocao = null, motivo_remocao_codigo = null
   where id = p_id returning * into v_depois;
  insert into public.remocoes_relato(ocorrencia_id, admin_id, motivo_privado) values (p_id, auth.uid(), v_motivo)
  on conflict (ocorrencia_id) do update set admin_id = excluded.admin_id, motivo_privado = excluded.motivo_privado, criado_em = clock_timestamp();
  update public.comentarios_relato set oculto = true where ocorrencia_id = p_id and not oculto;
  perform interno.registra_historico(p_id, 'relato_falso_removido', v_motivo,
    to_jsonb(v_antes) - 'autor_user_id', to_jsonb(v_depois) - 'autor_user_id');
  if v_email is not null then
    insert into public.outbox_notificacoes(ocorrencia_id, destinatario, tipo, payload)
      values (p_id, v_email, 'relato_removido_falso', jsonb_build_object('motivo', v_motivo))
    on conflict (ocorrencia_id, tipo) do update set destinatario = excluded.destinatario, payload = excluded.payload,
      enviado_em = null, tentativas = 0, criado_em = clock_timestamp();
  end if;
end
$$;

create or replace function public.admin_rotacionar_codigo(p_usuario_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_codigo text := replace(gen_random_uuid()::text, '-', '');
begin
  perform interno.admin_exigir_capacidades_serializadas(array['gerir_sistema']::text[], p_usuario_id);
  if not interno.admin_travar_conta(p_usuario_id) then raise exception 'sem permissão' using errcode = '42501'; end if;
  update interno.admin_fatores set versao = gen_random_uuid(), codigo_hash = sha256(convert_to(v_codigo, 'UTF8'))
    where user_id = p_usuario_id and tipo = 'codigo';
  if not found then raise exception 'código não cadastrado' using errcode = 'P0002'; end if;
  update interno.admin_seguranca set tentativas = 0, tentativas_janela = null where user_id = p_usuario_id;
  perform interno.registra_historico(null, 'admin_codigo_rotacionado', null, null, jsonb_build_object('user_id', p_usuario_id));
  return v_codigo;
end
$$;

create or replace function public.admin_iniciar_recuperacao_totp(p_usuario_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_fator interno.admin_fatores;
begin
  perform interno.admin_exigir_capacidades_serializadas(array['gerir_sistema']::text[], p_usuario_id);
  if not interno.admin_travar_conta(p_usuario_id) then raise exception 'sem permissão' using errcode = '42501'; end if;
  select * into v_fator from interno.admin_fatores where user_id = p_usuario_id and tipo = 'totp';
  if not found then raise exception 'TOTP não cadastrado' using errcode = 'P0002'; end if;
  if not v_fator.recuperacao_pendente then
    update interno.admin_fatores set versao = gen_random_uuid(), recuperacao_pendente = true
      where user_id = p_usuario_id;
    perform interno.admin_revogar_sessoes_da_conta(p_usuario_id);
    perform interno.registra_historico(null, 'admin_totp_recuperacao_iniciada', null, null,
      jsonb_build_object('user_id', p_usuario_id));
  end if;
  return v_fator.totp_id;
end
$$;
