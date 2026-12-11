-- BEGIN GENERATED POLICY: src/lib/seguranca/papeis.json
-- Gerado por scripts/gerar-politica-admin.mjs a partir de src/lib/seguranca/papeis.json.
create or replace function interno.papel_tem_capacidade(p_papel text, p_capacidade text)
returns boolean language sql immutable set search_path = ''
as $$
  select coalesce(case p_papel
    when 'consulta_dados' then p_capacidade in ('ler_dados_brutos')
    when 'dev' then p_capacidade in ('comentar_relato', 'convidar_moderador', 'gerir_sistema', 'ler_contatos', 'ler_dados_brutos', 'ler_relatos_moderacao', 'remover_relato_falso')
    when 'gestor' then p_capacidade in ('comentar_relato', 'convidar_moderador', 'ler_contatos', 'ler_relatos_moderacao', 'remover_relato_falso')
    when 'moderador' then p_capacidade in ('comentar_relato', 'ler_contatos', 'ler_relatos_moderacao', 'remover_relato_falso')
    else false
  end, false)
$$;
revoke all on function interno.papel_tem_capacidade(text, text) from public;
-- END GENERATED POLICY

alter table public.administradores alter column papel type text using
  case papel::text when 'superadmin' then 'gestor' else papel::text end;
alter table public.administradores
  add constraint administradores_papel_catalogo
  check (papel in ('consulta_dados', 'moderador', 'gestor', 'dev'));
alter table public.administradores
  add column gestor_id uuid references auth.users(id) on delete set null;

create table public.admin_cotas_gestor (
  gestor_id uuid primary key references auth.users(id) on delete cascade,
  max_moderadores integer not null check (max_moderadores >= 0),
  atualizado_por uuid references auth.users(id) on delete set null,
  atualizado_em timestamptz not null default now()
);

create table public.admin_convites (
  id uuid primary key default gen_random_uuid(),
  gestor_id uuid not null references auth.users(id) on delete cascade,
  auth_user_id uuid references auth.users(id) on delete set null,
  email text not null check (email = lower(btrim(email)) and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  idempotency_key uuid not null,
  status text not null default 'reservado' check (status in ('reservado', 'enviado', 'aceito', 'cancelado', 'expirado')),
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '7 days',
  unique (gestor_id, idempotency_key)
);
create unique index admin_convites_email_pendente_idx
  on public.admin_convites(gestor_id, email) where status in ('reservado', 'enviado');
create unique index admin_convites_email_pendente_global_idx
  on public.admin_convites(email) where status in ('reservado', 'enviado');
create index admin_convites_cota_idx on public.admin_convites(gestor_id, expira_em) where status in ('reservado', 'enviado');
alter table public.administradores
  add column convite_pendente_id uuid references public.admin_convites(id) on delete set null;
create unique index administradores_convite_pendente_idx
  on public.administradores(convite_pendente_id) where convite_pendente_id is not null;

create table public.auditoria_consulta_contato (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users(id) on delete set null,
  cliente_id uuid references auth.users(id) on delete set null,
  ocorrencia_id uuid references public.ocorrencias(id) on delete set null,
  session_id uuid,
  consultado_em timestamptz not null default clock_timestamp()
);
alter table public.auditoria_consulta_contato enable row level security;
revoke all on public.auditoria_consulta_contato from public, anon, authenticated, service_role;
create function interno.audit_contato_somente_insercao()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
     and (to_jsonb(new) - array['admin_id', 'cliente_id', 'ocorrencia_id'])
         is not distinct from (to_jsonb(old) - array['admin_id', 'cliente_id', 'ocorrencia_id'])
     and ((old.admin_id is not null and new.admin_id is null)
       or (old.cliente_id is not null and new.cliente_id is null)
       or (old.ocorrencia_id is not null and new.ocorrencia_id is null)) then
    return new;
  end if;
  raise exception 'auditoria de contato é somente inserção' using errcode = '42501';
end
$$;
create trigger auditoria_contato_somente_insercao
  before update or delete on public.auditoria_consulta_contato
  for each row execute function interno.audit_contato_somente_insercao();

-- A próxima migração instala a verificação de Auth, fator e bloqueio.
-- Até sua aplicação, nenhum caminho administrativo é aberto.
create function interno.admin_sessao_autorizada()
returns boolean language sql stable security definer set search_path = '' as $$
  select false
$$;
revoke all on function interno.admin_sessao_autorizada() from public, anon, authenticated, service_role;

create function interno.papel_admin_atual()
returns text language sql stable security definer set search_path = '' as $$
  select a.papel from public.administradores a
   where a.user_id = auth.uid() and a.ativo and interno.admin_sessao_autorizada()
$$;
revoke all on function interno.papel_admin_atual() from public, anon;
grant execute on function interno.papel_admin_atual() to authenticated;

create or replace function interno.papel_atual()
returns public.papel_admin language sql stable security definer set search_path = '' as $$
  -- Compatibilidade de assinatura para rotinas antigas. A autorização atual
  -- usa exclusivamente papel_tem_capacidade gerada do catálogo canônico.
  select null::public.papel_admin
$$;

create or replace function interno.admin_tem_capacidade(p_capacidade text)
returns boolean language sql stable security definer set search_path = '' as $$
  select interno.papel_tem_capacidade(interno.papel_admin_atual(), p_capacidade)
$$;
revoke all on function interno.admin_tem_capacidade(text) from public, anon;
grant execute on function interno.admin_tem_capacidade(text) to authenticated;

-- Edge Functions consultam a capacidade derivada do catálogo, sem manter uma lista paralela de papéis.
create function public.admin_pode(p_capacidade text)
returns boolean language sql stable security definer set search_path = '' as $$
  select interno.admin_tem_capacidade(p_capacidade)
$$;
revoke all on function public.admin_pode(text) from public, anon, service_role;
grant execute on function public.admin_pode(text) to authenticated;

create or replace function interno.eh_admin(p_minimo public.papel_admin)
returns boolean language sql stable security definer set search_path = '' as $$
  -- Caminhos antigos de autorização ficam fechados; não manter uma segunda
  -- matriz papel→nível em paralelo ao catálogo de capacidades.
  select false
$$;
create or replace function interno.exige_admin(p_minimo public.papel_admin)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  raise exception 'caminho administrativo legado desativado' using errcode = '42501';
end
$$;
revoke all on function interno.papel_atual(), interno.eh_admin(public.papel_admin),
  interno.exige_admin(public.papel_admin) from public, anon, authenticated, service_role;

create function public.admin_comentar_relato(p_id uuid, p_texto text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_texto text := nullif(btrim(p_texto), '');
begin
  if not interno.admin_tem_capacidade('comentar_relato') then raise exception 'sem permissão' using errcode = '42501'; end if;
  if v_texto is null or char_length(v_texto) > 4000 then raise exception 'comentário inválido' using errcode = '22023'; end if;
  perform 1 from public.ocorrencias where id = p_id and moderacao = 'publicado' for update;
  if not found then raise exception 'relato não encontrado' using errcode = 'P0002'; end if;
  insert into public.comentarios_relato(ocorrencia_id, admin_id, texto)
    values (p_id, auth.uid(), v_texto) returning id into v_id;
  perform interno.registra_historico(p_id, 'comentario_admin', null, null, jsonb_build_object('comentario_id', v_id));
  return v_id;
end
$$;
revoke all on function public.admin_comentar_relato(uuid, text) from public, anon, service_role;
grant execute on function public.admin_comentar_relato(uuid, text) to authenticated;

create function public.admin_consultar_contato(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_resultado jsonb;
begin
  if not interno.admin_tem_capacidade('ler_contatos') then raise exception 'sem permissão' using errcode = '42501'; end if;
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
revoke all on function public.admin_consultar_contato(uuid) from public, anon, service_role;
grant execute on function public.admin_consultar_contato(uuid) to authenticated;

create function public.admin_reservar_convite(p_email text, p_idempotency_key uuid)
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
  if not interno.admin_tem_capacidade('convidar_moderador') then raise exception 'sem permissão' using errcode = '42501'; end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or p_idempotency_key is null then
    raise exception 'convite inválido' using errcode = '22023';
  end if;
  perform 1 from public.administradores where user_id = v_gestor and ativo for update;
  if not found or not interno.admin_tem_capacidade('convidar_moderador') then
    raise exception 'sem permissão' using errcode = '42501';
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
revoke all on function public.admin_reservar_convite(text, uuid) from public, anon, service_role;
grant execute on function public.admin_reservar_convite(text, uuid) to authenticated;

create function public.admin_finalizar_convite(p_convite_id uuid, p_auth_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_convite public.admin_convites;
begin
  select * into v_convite from public.admin_convites where id = p_convite_id for update;
  if not found or v_convite.gestor_id <> auth.uid() then
    raise exception 'convite indisponível' using errcode = '42501';
  end if;
  if v_convite.status = 'aceito' and v_convite.auth_user_id = p_auth_user_id then return; end if;
  if v_convite.status not in ('reservado', 'enviado') or v_convite.expira_em <= now() then
    raise exception 'convite indisponível' using errcode = '42501';
  end if;
  if not interno.admin_tem_capacidade('convidar_moderador') then raise exception 'sem permissão' using errcode = '42501'; end if;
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
revoke all on function public.admin_finalizar_convite(uuid, uuid) from public, anon, service_role;
grant execute on function public.admin_finalizar_convite(uuid, uuid) to authenticated;

create function public.admin_cancelar_convite(p_convite_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_convite public.admin_convites;
begin
  if not interno.admin_tem_capacidade('convidar_moderador')
     and not interno.admin_tem_capacidade('gerir_sistema') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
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
revoke all on function public.admin_cancelar_convite(uuid) from public, anon, service_role;
grant execute on function public.admin_cancelar_convite(uuid) to authenticated;

create function public.admin_ajustar_cota_gestor(p_gestor_id uuid, p_max_moderadores integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not interno.admin_tem_capacidade('gerir_sistema') then raise exception 'sem permissão' using errcode = '42501'; end if;
  if p_max_moderadores is null or p_max_moderadores < 0 then raise exception 'cota inválida' using errcode = '22023'; end if;
  perform 1 from public.administradores where user_id = p_gestor_id and ativo and papel = 'gestor' for update;
  if not found then
    raise exception 'gestor inexistente' using errcode = 'P0002';
  end if;
  insert into public.admin_cotas_gestor(gestor_id, max_moderadores, atualizado_por)
    values (p_gestor_id, p_max_moderadores, auth.uid())
  on conflict (gestor_id) do update
    set max_moderadores = excluded.max_moderadores, atualizado_por = excluded.atualizado_por, atualizado_em = now();
  perform interno.registra_historico(null, 'cota_convite_alterada', null, null,
    jsonb_build_object('gestor_id', p_gestor_id, 'max_moderadores', p_max_moderadores));
end
$$;
revoke all on function public.admin_ajustar_cota_gestor(uuid, integer) from public, anon, service_role;
grant execute on function public.admin_ajustar_cota_gestor(uuid, integer) to authenticated;

create function public.admin_alterar_papel(p_user_id uuid, p_papel text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_antes text;
begin
  if not interno.admin_tem_capacidade('gerir_sistema') then raise exception 'sem permissão' using errcode = '42501'; end if;
  if p_papel not in ('consulta_dados', 'moderador', 'gestor') then raise exception 'papel inválido' using errcode = '22023'; end if;
  select papel into v_antes from public.administradores where user_id = p_user_id for update;
  if not found then raise exception 'administrador não encontrado' using errcode = 'P0002'; end if;
  update public.administradores set papel = p_papel, gestor_id = case when p_papel = 'moderador' then gestor_id else null end
   where user_id = p_user_id;
  perform interno.registra_historico(null, 'papel_admin_alterado', null,
    jsonb_build_object('admin_id', p_user_id, 'papel', v_antes), jsonb_build_object('admin_id', p_user_id, 'papel', p_papel));
end
$$;
revoke all on function public.admin_alterar_papel(uuid, text) from public, anon, service_role;
grant execute on function public.admin_alterar_papel(uuid, text) to authenticated;

create function public.admin_desativar(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_antes public.administradores;
begin
  if not interno.admin_tem_capacidade('gerir_sistema') then raise exception 'sem permissão' using errcode = '42501'; end if;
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
revoke all on function public.admin_desativar(uuid) from public, anon, service_role;
grant execute on function public.admin_desativar(uuid) to authenticated;

create function public.admin_listar_equipe()
returns table(user_id uuid, email text, papel text, ativo boolean, gestor_id uuid, criado_em timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not interno.admin_tem_capacidade('convidar_moderador') and not interno.admin_tem_capacidade('gerir_sistema') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  return query select a.user_id, u.email, a.papel, a.ativo, a.gestor_id, a.criado_em
    from public.administradores a join auth.users u on u.id = a.user_id
   where interno.admin_tem_capacidade('gerir_sistema') or a.gestor_id = auth.uid() or a.user_id = auth.uid()
   order by a.criado_em, a.user_id;
end
$$;
revoke all on function public.admin_listar_equipe() from public, anon, service_role;
grant execute on function public.admin_listar_equipe() to authenticated;

-- O hook precisa serializar aceite e desativação do Gestor, mas não deve
-- receber UPDATE amplo em administradores apenas para usar SELECT FOR SHARE.
create function interno.bloquear_gestores_convite(p_email text, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform a.user_id from public.administradores a
   where exists (select 1 from public.admin_convites i where i.gestor_id = a.user_id
     and i.email = p_email and i.status in ('reservado', 'enviado') and i.expira_em > now()
     and (i.auth_user_id is null or i.auth_user_id = p_user))
   order by a.user_id for share;
end
$$;
revoke all on function interno.bloquear_gestores_convite(text, uuid) from public, anon, authenticated, service_role;
grant execute on function interno.bloquear_gestores_convite(text, uuid) to supabase_auth_admin;

create function interno.cancelar_convites_gestores_inativos(p_email text, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  with cancelados as (
    update public.admin_convites i set status = 'cancelado', auth_user_id = coalesce(i.auth_user_id, p_user)
     where i.email = p_email and i.status in ('reservado', 'enviado') and i.expira_em > now()
       and (i.auth_user_id is null or i.auth_user_id = p_user)
       and not exists (select 1 from public.administradores g where g.user_id = i.gestor_id and g.ativo
         and interno.papel_tem_capacidade(g.papel, 'convidar_moderador'))
    returning i.id
  )
  delete from public.administradores a using cancelados c
    where a.convite_pendente_id = c.id and not a.ativo;
end
$$;
revoke all on function interno.cancelar_convites_gestores_inativos(text, uuid) from public, anon, authenticated, service_role;
grant execute on function interno.cancelar_convites_gestores_inativos(text, uuid) to supabase_auth_admin;

-- O Supabase Auth cria/atualiza contas; aceitação do convite não é papel vindo do navegador.
create or replace function public.observatorio_custom_access_token_hook(event jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  v_claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
  v_metodo text := event ->> 'authentication_method';
  v_user uuid := nullif(event ->> 'user_id', '')::uuid;
  v_email text := lower(nullif(v_claims ->> 'email', ''));
begin
  if v_metodo = 'token_refresh' then
    select value ->> 'method' into v_metodo
      from jsonb_array_elements(coalesce(v_claims -> 'amr', '[]'::jsonb)) as amr(value)
     where value ->> 'method' in ('password', 'oauth')
     order by (value ->> 'timestamp')::numeric desc limit 1;
  end if;
  if v_metodo in ('password', 'oauth') then
    v_claims := jsonb_set(v_claims, '{observatorio_auth_method}', to_jsonb(v_metodo), true);
  else
    v_claims := v_claims - 'observatorio_auth_method';
  end if;
  if v_metodo in ('email/signup', 'email_change', 'magiclink', 'otp') and v_user is not null and v_email is not null then
    update public.perfis_clientes set email_confirmado_para = v_email
     where user_id = v_user and exists(select 1 from auth.users u where u.id = v_user and lower(u.email) = v_email and u.email_confirmed_at is not null);
  end if;
  if v_user is not null and v_email is not null and v_metodo in ('invite', 'magiclink', 'oauth', 'password') then
    -- Trava o gestor antes de avaliar o convite; o link pode ser aberto enquanto a Edge Function ainda finaliza o envio.
    perform interno.bloquear_gestores_convite(v_email, v_user);
    perform interno.cancelar_convites_gestores_inativos(v_email, v_user);
    with aceitos as (
      update public.admin_convites i set auth_user_id = v_user, status = 'aceito'
       where i.email = v_email and i.status in ('reservado', 'enviado') and i.expira_em > now()
         and (i.auth_user_id is null or i.auth_user_id = v_user)
         and exists (select 1 from public.administradores g where g.user_id = i.gestor_id and g.ativo
           and interno.papel_tem_capacidade(g.papel, 'convidar_moderador'))
         and not exists (select 1 from public.administradores existente where existente.user_id = v_user
           and (existente.convite_pendente_id is distinct from i.id or existente.ativo))
      returning i.gestor_id, i.id
    )
    insert into public.administradores(user_id, papel, ativo, gestor_id, convite_pendente_id)
      select v_user, 'moderador', true, aceitos.gestor_id, null from aceitos
    on conflict (user_id) do update set ativo = true, convite_pendente_id = null
      where administradores.papel = 'moderador' and administradores.gestor_id = excluded.gestor_id
        and administradores.convite_pendente_id = (select id from aceitos) and not administradores.ativo;
  end if;
  return jsonb_build_object('claims', v_claims);
end
$$;
revoke all on function public.observatorio_custom_access_token_hook(jsonb) from public, anon, authenticated, service_role;
grant usage on schema public to supabase_auth_admin;
grant usage on schema auth to supabase_auth_admin;
grant usage on schema interno to supabase_auth_admin;
grant execute on function interno.papel_tem_capacidade(text, text) to supabase_auth_admin;
  grant select on public.perfis_clientes, public.admin_convites, public.administradores to supabase_auth_admin;
  grant update (email_confirmado_para) on public.perfis_clientes to supabase_auth_admin;
grant update (status, auth_user_id) on public.admin_convites to supabase_auth_admin;
grant update (ativo, convite_pendente_id) on public.administradores to supabase_auth_admin;
grant insert (user_id, papel, ativo, gestor_id, convite_pendente_id) on public.administradores to supabase_auth_admin;
grant select on auth.users to supabase_auth_admin;
grant execute on function public.observatorio_custom_access_token_hook(jsonb) to supabase_auth_admin;
create policy perfil_hook_admin_invite on public.admin_convites
  for update to supabase_auth_admin using (true) with check (true);
create policy perfil_hook_admin_convite_consulta on public.admin_convites
  for select to supabase_auth_admin using (true);
create policy admin_hook_aceita_convite on public.administradores
  for update to supabase_auth_admin using (true) with check (true);
create policy admin_hook_convite_consulta on public.administradores
  for select to supabase_auth_admin using (true);
create policy admin_hook_aceita_convite_inserir on public.administradores
  for insert to supabase_auth_admin with check (papel = 'moderador' and ativo and convite_pendente_id is null);

-- O motivo privado não pode vazar por campo antigo nem por RPC chamada diretamente.
create or replace function public.admin_remover_relato_falso(p_id uuid, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_antes public.ocorrencias; v_depois public.ocorrencias; v_email text; v_motivo text := nullif(btrim(p_motivo), '');
begin
  if not interno.admin_tem_capacidade('remover_relato_falso') then raise exception 'sem permissão' using errcode = '42501'; end if;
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
revoke all on function public.admin_remover_relato_falso(uuid, text) from public, anon, service_role;
grant execute on function public.admin_remover_relato_falso(uuid, text) to authenticated;

-- Retira privilégios amplos introduzidos pelo estado anterior; todo acesso começa negado.
revoke all on all tables in schema public, interno from public, anon, authenticated;
revoke all on all sequences in schema public, interno from public, anon, authenticated;
revoke execute on all routines in schema public, interno from public, anon, authenticated;
revoke usage on schema interno from public, anon;
revoke create on schema public, interno from public, anon, authenticated;

-- REVOKE no nível da relação não remove grants independentes de coluna.
-- Limpa ACLs de instalações anteriores antes de reaplicar as projeções aprovadas.
do $$
declare r record;
begin
  for r in
    select n.nspname, c.relname, a.attname
      from pg_attribute a
      join pg_class c on c.oid = a.attrelid
      join pg_namespace n on n.oid = c.relnamespace
     where (n.nspname in ('public', 'interno') or (n.nspname = 'storage' and c.relname = 'objects'))
       and c.relkind in ('r', 'p', 'v', 'm', 'f')
       and a.attnum > 0 and not a.attisdropped
       and exists (
         select 1 from aclexplode(a.attacl) acl
          where acl.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid)
       )
  loop
    execute format('revoke all (%I) on table %I.%I from public, anon, authenticated',
      r.attname, r.nspname, r.relname);
  end loop;
end
$$;

alter table public.municipios enable row level security;
alter table public.categorias enable row level security;
alter table public.ocorrencias enable row level security;
alter table public.imagens enable row level security;
alter table public.atualizacoes enable row level security;
alter table public.denuncias enable row level security;
alter table public.respostas enable row level security;
alter table public.administradores enable row level security;
alter table public.historico_moderacao enable row level security;
alter table public.contatos_privados enable row level security;
alter table public.confirmacoes enable row level security;
alter table public.motivos_remocao enable row level security;
alter table public.comentarios_relato enable row level security;
alter table public.perfis_clientes enable row level security;
alter table public.remocoes_relato enable row level security;
alter table public.outbox_notificacoes enable row level security;
alter table public.admin_cotas_gestor enable row level security;
alter table public.admin_convites enable row level security;

drop policy if exists leitura_publica on public.municipios;
drop policy if exists leitura_publica on public.categorias;
create policy municipios_publicos on public.municipios for select to anon, authenticated using (true);
create policy categorias_publicas on public.categorias for select to anon, authenticated using (true);
create policy ocorrencias_admin_ou_consulta on public.ocorrencias for select to authenticated
  using (interno.admin_tem_capacidade('ler_relatos_moderacao') or interno.admin_tem_capacidade('ler_dados_brutos'));
create policy imagens_dados_brutos on public.imagens for select to authenticated
  using (interno.admin_tem_capacidade('ler_dados_brutos'));
create policy atualizacoes_admin_ou_consulta on public.atualizacoes for select to authenticated
  using (interno.admin_tem_capacidade('ler_relatos_moderacao') or interno.admin_tem_capacidade('ler_dados_brutos'));
drop policy if exists admin_le on public.imagens;
drop policy if exists admin_le on public.ocorrencias;
drop policy if exists admin_le on public.atualizacoes;
drop policy if exists admin_le on public.denuncias;
drop policy if exists admin_le on public.respostas;
drop policy if exists admin_le on public.motivos_remocao;
drop policy if exists gestor_le on public.historico_moderacao;
-- As views públicas projetam somente os campos públicos definidos para cada tabela.
drop policy if exists comentarios_de_relato_publicado on public.comentarios_relato;
create policy denuncias_dados_brutos on public.denuncias for select to authenticated
  using (interno.admin_tem_capacidade('ler_dados_brutos'));
create policy respostas_dados_brutos on public.respostas for select to authenticated
  using (interno.admin_tem_capacidade('ler_dados_brutos'));
create policy auditoria_dados_brutos on public.historico_moderacao for select to authenticated
  using (interno.admin_tem_capacidade('ler_dados_brutos'));
drop policy if exists ve_proprio_ou_superadmin on public.administradores;
drop policy if exists superadmin_insere on public.administradores;
drop policy if exists superadmin_altera on public.administradores;
drop policy if exists superadmin_remove on public.administradores;
create policy admin_proprio_ou_dev on public.administradores for select to authenticated
  using ((user_id = (select auth.uid()) and interno.papel_admin_atual() is not null)
      or interno.admin_tem_capacidade('gerir_sistema'));

grant select on public.municipios, public.categorias to anon, authenticated;
grant select on public.v_ocorrencias_publicas, public.v_imagens_publicas, public.v_atualizacoes_publicas,
  public.v_respostas_publicas, public.v_indicadores_gerais, public.v_indicadores_municipio_categoria,
  public.v_indicadores_mensal, public.v_indicadores_situacao, public.v_dados_painel,
  public.v_comentarios_publicos to anon, authenticated;
grant select on public.imagens, public.atualizacoes, public.denuncias to authenticated;
-- As leituras brutas não substituem o RPC auditado de contato nem expõem snapshots com dados pessoais.
grant select (id, protocolo, municipio_id, categoria_id, titulo, descricao, situacao, moderacao,
  anonimo, verificado, criado_em, publicado_em, removido_em, atualizado_em, versao_admin,
  motivo_remocao_codigo, duplicata_de, gerado) on public.ocorrencias to authenticated;
grant select (id, ocorrencia_id, autor_vinculo, texto, status, criado_em,
  revisado_por, revisado_em, versao_admin) on public.respostas to authenticated;
grant select (id, ocorrencia_id, admin_id, acao, criado_em) on public.historico_moderacao to authenticated;
grant select on public.administradores to authenticated;
grant select on public.perfis_clientes to authenticated;
grant usage on schema interno to authenticated;
-- As views públicas existentes chamam esta função como o leitor.
grant execute on function interno.gerado_visivel(boolean) to anon, authenticated;
grant execute on function interno.papel_admin_atual(), interno.admin_tem_capacidade(text) to authenticated;

grant execute on function public.cliente_atualizar_telefone(text), public.elegibilidade_publicacao(),
  public.registrar_ocorrencia(smallint, smallint, text, text, boolean, text, text, boolean, text,
    public.moderacao_ocorrencia, integer, uuid, bytea),
  public.cliente_motivo_remocao(uuid), public.admin_comentar_relato(uuid, text),
  public.admin_remover_relato_falso(uuid, text),
  public.admin_consultar_contato(uuid), public.admin_reservar_convite(text, uuid),
  public.admin_finalizar_convite(uuid, uuid), public.admin_cancelar_convite(uuid),
  public.admin_ajustar_cota_gestor(uuid, integer), public.admin_alterar_papel(uuid, text),
  public.admin_desativar(uuid), public.admin_listar_equipe() to authenticated;
grant execute on function public.acompanhar_ocorrencia(uuid), public.registrar_confirmacao(uuid, bytea),
  public.registrar_denuncia(uuid, text, text, bytea), public.registrar_resposta(uuid, text, text, text, bytea)
  to anon, authenticated;

-- Elimina a política aberta de Storage criada por 028 e fecha escrita até 033 instalar a regra por sessão.
do $$
begin
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists observatorio_objetos_publicos on storage.objects';
    execute 'revoke all on storage.objects from public, anon, authenticated';
  end if;
end
$$;
