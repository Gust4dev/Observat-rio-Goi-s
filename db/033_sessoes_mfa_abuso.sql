-- A sessão Auth e a prova do fator precisam continuar válidas para cada operação.
create table interno.admin_fatores (
  user_id uuid primary key references public.administradores(user_id) on delete cascade,
  tipo text not null check (tipo in ('totp', 'codigo')),
  versao uuid not null default gen_random_uuid(),
  totp_id uuid,
  codigo_hash bytea,
  recuperacao_pendente boolean not null default false check (not recuperacao_pendente or tipo = 'totp'),
  check (
    (tipo = 'totp' and totp_id is not null and codigo_hash is null) or
    (tipo = 'codigo' and totp_id is null and codigo_hash is not null and octet_length(codigo_hash) = 32)
  )
);
create table interno.admin_seguranca (
  user_id uuid primary key references public.administradores(user_id) on delete cascade,
  desafio_versao bigint not null default 0,
  desafio_em timestamptz,
  ultimo_episodio timestamptz,
  episodios integer not null default 0,
  bloqueado_ate timestamptz,
  janela_requisicoes timestamptz,
  requisicoes integer not null default 0,
  tentativas_janela timestamptz,
  tentativas integer not null default 0,
  reconfigurar_fator_apos timestamptz
);
-- A escalada automática fica desabilitada até o responsável aprovar o limiar.
create table interno.configuracao_abuso_admin (
  singleton boolean primary key default true check (singleton),
  limite_solicitacoes_por_minuto integer check (limite_solicitacoes_por_minuto is null or limite_solicitacoes_por_minuto > 0)
);
insert into interno.configuracao_abuso_admin(singleton, limite_solicitacoes_por_minuto) values (true, null);
create table interno.admin_sessoes (
  session_id uuid primary key,
  user_id uuid not null references public.administradores(user_id) on delete cascade,
  fator_versao uuid,
  desafio_versao bigint,
  revogada_em timestamptz
);
revoke all on interno.admin_fatores, interno.admin_seguranca, interno.admin_sessoes
  from public, anon, authenticated, service_role;
revoke all on interno.configuracao_abuso_admin from public, anon, authenticated, service_role;

create function interno.admin_revogar_ao_mudar_papel()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update interno.admin_sessoes set revogada_em = clock_timestamp()
    where user_id = new.user_id and revogada_em is null;
  return new;
end
$$;
revoke all on function interno.admin_revogar_ao_mudar_papel() from public, anon, authenticated, service_role;
create trigger admin_revogar_ao_mudar_papel
  after update of ativo, papel on public.administradores
  for each row when (old.ativo is distinct from new.ativo or old.papel is distinct from new.papel)
  execute function interno.admin_revogar_ao_mudar_papel();

create function interno.admin_sessao_identificada()
returns uuid language sql stable security definer set search_path = '' as $$
  select s.id
    from auth.sessions s
   where s.id = case
     when auth.jwt()->>'session_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
     then (auth.jwt()->>'session_id')::uuid end
     and s.user_id = auth.uid()
     and (s.not_after is null or s.not_after > statement_timestamp())
     and exists (
       select 1 from auth.mfa_amr_claims c where c.session_id = s.id
         and c.authentication_method in ('password', 'oauth')
     )
     and not exists (
       select 1 from interno.admin_sessoes a where a.session_id = s.id and a.revogada_em is not null
     )
$$;

create function interno.admin_totp_atual(p_session_id uuid)
returns table(fator_id uuid, verificado_em timestamptz, fator_criado_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select f.id, c.updated_at, f.created_at
    from auth.sessions s
    join auth.mfa_factors f on f.id = s.factor_id and f.user_id = s.user_id
    join auth.mfa_amr_claims c on c.session_id = s.id and c.authentication_method = 'totp'
   where s.id = p_session_id and s.aal::text = 'aal2'
     and f.factor_type::text = 'totp' and f.status::text = 'verified'
     and auth.jwt()->>'aal' = 'aal2'
     and case when jsonb_typeof(auth.jwt()->'amr') = 'array' then
       exists (
         select 1 from jsonb_array_elements(auth.jwt()->'amr') e
          where e->>'method' = 'totp'
            and e->>'timestamp' = floor(extract(epoch from c.updated_at))::bigint::text
       )
       else false end
$$;

create or replace function interno.admin_sessao_autorizada()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from interno.admin_sessoes s
      join interno.admin_fatores f on f.user_id = s.user_id and f.versao = s.fator_versao
      join interno.admin_seguranca e on e.user_id = s.user_id and e.desafio_versao = s.desafio_versao
     where s.session_id = interno.admin_sessao_identificada() and s.user_id = auth.uid()
       and s.revogada_em is null and not f.recuperacao_pendente
       and (e.bloqueado_ate is null or e.bloqueado_ate <= statement_timestamp())
       and (
         f.tipo = 'codigo' or exists (
           select 1 from interno.admin_totp_atual(s.session_id) t
            where t.fator_id = f.totp_id and (e.desafio_em is null or t.verificado_em > e.desafio_em)
         )
       )
  )
$$;

-- Serializa verificação, rotação do fator e escalonamento por conta.
create function interno.admin_travar_conta(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.administradores where user_id = p_user_id and ativo for update;
  if not found then return false; end if;
  insert into interno.admin_seguranca(user_id) values (p_user_id) on conflict (user_id) do nothing;
  return true;
end
$$;

create function interno.admin_registrar_prova(p_session_id uuid, p_versao uuid)
returns void language sql security definer set search_path = '' as $$
  insert into interno.admin_sessoes(session_id, user_id, fator_versao, desafio_versao)
    select p_session_id, auth.uid(), p_versao, e.desafio_versao
      from interno.admin_seguranca e where e.user_id = auth.uid()
  on conflict (session_id) do update set
    fator_versao = excluded.fator_versao,
    desafio_versao = excluded.desafio_versao
  where admin_sessoes.revogada_em is null
$$;

create function public.admin_estado_sessao()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_build_object(
      'user_id', a.user_id, 'session_id', s.id, 'papel', a.papel,
      'fator', f.tipo, 'autorizado', interno.admin_sessao_autorizada(),
      'desafio_pendente', coalesce(e.desafio_versao > 0 and e.desafio_versao <> coalesce(v.desafio_versao, -1), false),
      'bloqueado_ate', case when e.bloqueado_ate > statement_timestamp() then e.bloqueado_ate end
    )
    from public.administradores a
    join auth.sessions s on s.id = interno.admin_sessao_identificada()
    left join interno.admin_fatores f on f.user_id = a.user_id
    left join interno.admin_seguranca e on e.user_id = a.user_id
    left join interno.admin_sessoes v on v.session_id = s.id
    where a.user_id = auth.uid() and a.ativo
  ), jsonb_build_object('autorizado', false))
$$;

create function interno.admin_contar_requisicao(p_user_id uuid, p_agora timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare
  e interno.admin_seguranca;
  v_janela timestamptz := date_trunc('minute', p_agora);
  v_limite integer;
begin
  if not interno.admin_travar_conta(p_user_id) then return; end if;
  select limite_solicitacoes_por_minuto into v_limite
    from interno.configuracao_abuso_admin where singleton;
  if v_limite is null then return; end if;
  select * into e from interno.admin_seguranca where user_id = p_user_id;
  if e.bloqueado_ate > p_agora then return; end if;

  if e.ultimo_episodio <= p_agora - interval '15 minutes' then
    e.episodios := 0;
    e.ultimo_episodio := null;
    e.bloqueado_ate := null;
  end if;
  if e.janela_requisicoes is distinct from v_janela then
    e.janela_requisicoes := v_janela;
    e.requisicoes := 0;
  end if;
  e.requisicoes := least(e.requisicoes + 1, v_limite + 1);
  if e.requisicoes > v_limite and
     (e.ultimo_episodio is null or e.ultimo_episodio < v_janela) then
    e.episodios := e.episodios + 1;
    e.ultimo_episodio := p_agora;
    e.desafio_versao := e.desafio_versao + 1;
    e.desafio_em := p_agora;
    if e.episodios >= 3 then e.bloqueado_ate := p_agora + interval '24 hours'; end if;
    perform interno.registra_historico(null,
      case when e.episodios >= 3 then 'admin_bloqueio_abuso' else 'admin_desafio_abuso' end,
      null, null, jsonb_build_object('user_id', p_user_id, 'episodio', e.episodios));
  end if;
  update interno.admin_seguranca set
    desafio_versao = e.desafio_versao, desafio_em = e.desafio_em, ultimo_episodio = e.ultimo_episodio,
    episodios = e.episodios, bloqueado_ate = e.bloqueado_ate,
    janela_requisicoes = e.janela_requisicoes, requisicoes = e.requisicoes
  where user_id = p_user_id;
end
$$;

create function public.admin_contabilizar_requisicao()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if interno.admin_sessao_identificada() is not null then
    perform interno.admin_contar_requisicao(auth.uid(), clock_timestamp());
  end if;
  return public.admin_estado_sessao();
end
$$;

create function public.admin_ativar_codigo()
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_sessao uuid := interno.admin_sessao_identificada();
  v_versao uuid;
  v_codigo text := replace(gen_random_uuid()::text, '-', '');
begin
  if v_sessao is null or not interno.admin_travar_conta(auth.uid())
     or exists (select 1 from interno.admin_fatores where user_id = auth.uid())
     or exists (select 1 from auth.mfa_factors
       where user_id = auth.uid() and factor_type::text = 'totp' and status::text = 'verified')
     or exists (select 1 from interno.admin_seguranca where user_id = auth.uid() and bloqueado_ate > clock_timestamp())
  then raise exception 'ativação indisponível' using errcode = '42501'; end if;
  insert into interno.admin_fatores(user_id, tipo, codigo_hash)
    values (auth.uid(), 'codigo', sha256(convert_to(v_codigo, 'UTF8'))) returning versao into v_versao;
  perform interno.admin_registrar_prova(v_sessao, v_versao);
  perform interno.registra_historico(null, 'admin_fator_ativado', null, null, jsonb_build_object('tipo', 'codigo'));
  return v_codigo;
end
$$;

create function public.admin_verificar_codigo(p_codigo text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_sessao uuid := interno.admin_sessao_identificada();
  v_fator interno.admin_fatores;
  v_agora timestamptz := clock_timestamp();
begin
  if v_sessao is null or not interno.admin_travar_conta(auth.uid()) then return false; end if;
  if exists (select 1 from interno.admin_seguranca where user_id = auth.uid() and bloqueado_ate > v_agora)
  then return false; end if;
  select * into v_fator from interno.admin_fatores where user_id = auth.uid() and tipo = 'codigo';
  if not found then return false; end if;
  update interno.admin_seguranca set
    tentativas = case when coalesce(tentativas_janela, '-infinity') <= v_agora - interval '5 minutes' then 1 else tentativas + 1 end,
    tentativas_janela = case when coalesce(tentativas_janela, '-infinity') <= v_agora - interval '5 minutes' then v_agora else tentativas_janela end
    where user_id = auth.uid()
      and (tentativas < 5 or coalesce(tentativas_janela, '-infinity') <= v_agora - interval '5 minutes');
  if not found then return false; end if;
  if p_codigo is null or length(p_codigo) <> 32 or p_codigo !~ '^[0-9a-f]{32}$'
     or v_fator.codigo_hash is distinct from sha256(convert_to(p_codigo, 'UTF8'))
  then
    perform interno.registra_historico(null, 'admin_fator_recusado', null, null, jsonb_build_object('tipo', 'codigo'));
    return false;
  end if;
  update interno.admin_seguranca set tentativas = 0, tentativas_janela = null where user_id = auth.uid();
  perform interno.admin_registrar_prova(v_sessao, v_fator.versao);
  perform interno.registra_historico(null, 'admin_fator_verificado', null, null, jsonb_build_object('tipo', 'codigo'));
  return true;
end
$$;

create function public.admin_verificar_totp()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_sessao uuid := interno.admin_sessao_identificada();
  v_fator interno.admin_fatores;
  v_prova record;
begin
  if v_sessao is null or not interno.admin_travar_conta(auth.uid()) then return false; end if;
  select * into v_prova from interno.admin_totp_atual(v_sessao);
  if not found or exists (
    select 1 from interno.admin_seguranca where user_id = auth.uid()
      and (bloqueado_ate > clock_timestamp() or desafio_em >= v_prova.verificado_em
        or reconfigurar_fator_apos >= v_prova.fator_criado_em)
  ) then return false; end if;
  insert into interno.admin_fatores(user_id, tipo, totp_id)
    values (auth.uid(), 'totp', v_prova.fator_id) on conflict (user_id) do nothing;
  select * into v_fator from interno.admin_fatores where user_id = auth.uid();
  if v_fator.tipo is distinct from 'totp' or v_fator.totp_id is distinct from v_prova.fator_id
     or v_fator.recuperacao_pendente
  then return false; end if;
  perform interno.admin_registrar_prova(v_sessao, v_fator.versao);
  perform interno.registra_historico(null, 'admin_fator_verificado', null, null, jsonb_build_object('tipo', 'totp'));
  return true;
end
$$;

create function public.admin_rotacionar_codigo(p_usuario_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_codigo text := replace(gen_random_uuid()::text, '-', '');
begin
  if not interno.admin_tem_capacidade('gerir_sistema')
     or not interno.admin_travar_conta(p_usuario_id)
  then raise exception 'sem permissão' using errcode = '42501'; end if;
  update interno.admin_fatores set versao = gen_random_uuid(), codigo_hash = sha256(convert_to(v_codigo, 'UTF8'))
    where user_id = p_usuario_id and tipo = 'codigo';
  if not found then raise exception 'código não cadastrado' using errcode = 'P0002'; end if;
  update interno.admin_seguranca set tentativas = 0, tentativas_janela = null where user_id = p_usuario_id;
  perform interno.registra_historico(null, 'admin_codigo_rotacionado', null, null, jsonb_build_object('user_id', p_usuario_id));
  return v_codigo;
end
$$;

create function public.admin_revogar_sessao()
returns void language plpgsql security definer set search_path = '' as $$
declare v_sessao uuid := interno.admin_sessao_identificada();
begin
  if v_sessao is null or not interno.admin_travar_conta(auth.uid()) then return; end if;
  insert into interno.admin_sessoes(session_id, user_id, revogada_em)
    values (v_sessao, auth.uid(), clock_timestamp())
    on conflict (session_id) do update set revogada_em = excluded.revogada_em;
end
$$;

create function interno.admin_revogar_sessoes_da_conta(p_usuario_id uuid)
returns void language sql security definer set search_path = '' as $$
  insert into interno.admin_sessoes(session_id, user_id, revogada_em)
    select s.id, s.user_id, clock_timestamp() from auth.sessions s where s.user_id = p_usuario_id
    order by s.id
    on conflict (session_id) do update set revogada_em = coalesce(admin_sessoes.revogada_em, excluded.revogada_em)
$$;

create function public.admin_iniciar_recuperacao_totp(p_usuario_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_fator interno.admin_fatores;
begin
  if not interno.admin_tem_capacidade('gerir_sistema')
     or not interno.admin_travar_conta(p_usuario_id)
  then raise exception 'sem permissão' using errcode = '42501'; end if;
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

-- Chamado somente pela Edge Function após excluir o fator pela API oficial do Supabase.
create function public.admin_finalizar_recuperacao_totp(p_usuario_id uuid, p_fator_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_fator interno.admin_fatores;
begin
  if not interno.admin_travar_conta(p_usuario_id) then return false; end if;
  if exists (select 1 from auth.mfa_factors where id = p_fator_id) then return false; end if;
  select * into v_fator from interno.admin_fatores where user_id = p_usuario_id;
  if not found then
    return exists (select 1 from interno.admin_seguranca
      where user_id = p_usuario_id and reconfigurar_fator_apos is not null);
  end if;
  if not v_fator.recuperacao_pendente or v_fator.totp_id is distinct from p_fator_id
  then return false; end if;
  perform interno.admin_revogar_sessoes_da_conta(p_usuario_id);
  update interno.admin_seguranca set reconfigurar_fator_apos = clock_timestamp()
    where user_id = p_usuario_id;
  delete from interno.admin_fatores where user_id = p_usuario_id;
  return true;
end
$$;

revoke all on function interno.admin_sessao_identificada(), interno.admin_totp_atual(uuid),
  interno.admin_sessao_autorizada(), interno.admin_travar_conta(uuid),
  interno.admin_registrar_prova(uuid, uuid), interno.admin_contar_requisicao(uuid, timestamptz),
  interno.admin_revogar_sessoes_da_conta(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.admin_estado_sessao(), public.admin_contabilizar_requisicao(),
  public.admin_ativar_codigo(), public.admin_verificar_codigo(text), public.admin_verificar_totp(),
  public.admin_rotacionar_codigo(uuid), public.admin_revogar_sessao(),
  public.admin_iniciar_recuperacao_totp(uuid), public.admin_finalizar_recuperacao_totp(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_estado_sessao(), public.admin_contabilizar_requisicao(),
  public.admin_ativar_codigo(), public.admin_verificar_codigo(text), public.admin_verificar_totp(),
  public.admin_rotacionar_codigo(uuid), public.admin_revogar_sessao(),
  public.admin_iniciar_recuperacao_totp(uuid) to authenticated;
grant execute on function public.admin_finalizar_recuperacao_totp(uuid, uuid) to service_role;

do $$
begin
  if to_regclass('storage.objects') is not null then
    execute 'grant usage on schema storage to authenticated';
    execute 'grant select on storage.objects to authenticated';
    execute $policy$
      create policy observatorio_arquivo_restrito on storage.objects as restrictive
      for select to authenticated
      using (bucket_id <> 'imagens-quarentena' or interno.admin_tem_capacidade('ler_dados_brutos'))
    $policy$;
    execute $policy$
      create policy observatorio_arquivo_consulta on storage.objects for select to authenticated
      using (bucket_id = 'imagens-quarentena' and interno.admin_tem_capacidade('ler_dados_brutos'))
    $policy$;
  end if;
end
$$;
