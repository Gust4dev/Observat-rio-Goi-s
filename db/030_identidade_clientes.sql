-- Identidade de cliente, perfil privado e elegibilidade por sessão.
-- O método da sessão é inserido por custom_access_token_hook; sem claim, fecha por padrão.

create table public.perfis_clientes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email_confirmado_para text,
  telefone text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint perfil_email_confirmado_valido check (
    email_confirmado_para is null or email_confirmado_para = lower(btrim(email_confirmado_para))
  ),
  constraint perfil_telefone_e164 check (
    telefone is null or telefone ~ '^[+][1-9][0-9]{7,14}$'
  )
);
create unique index perfis_clientes_telefone_unico_idx
  on public.perfis_clientes(telefone) where telefone is not null;

alter table public.perfis_clientes enable row level security;
revoke all on public.perfis_clientes from public, anon, authenticated, service_role;
grant select on public.perfis_clientes to authenticated;
create policy perfil_cliente_proprio on public.perfis_clientes
  for select to authenticated using (user_id = (select auth.uid()));
create policy perfil_hook_email_confirmado on public.perfis_clientes
  for update to supabase_auth_admin using (true) with check (true);
create policy perfil_hook_email_consulta on public.perfis_clientes
  for select to supabase_auth_admin using (true);

create function interno.toca_perfil_cliente()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := clock_timestamp();
  return new;
end
$$;
create trigger perfis_clientes_toca_atualizado_em
  before update on public.perfis_clientes
  for each row execute function interno.toca_perfil_cliente();

create function interno.sincroniza_perfil_cliente_auth()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.perfis_clientes(user_id) values (new.id) on conflict (user_id) do nothing;
  elsif old.email is distinct from new.email then
    update public.perfis_clientes
       set email_confirmado_para = null
     where user_id = new.id;
  end if;
  return new;
end
$$;
revoke all on function interno.sincroniza_perfil_cliente_auth() from public, anon, authenticated, service_role;
create trigger auth_users_perfil_cliente_insert
  after insert on auth.users for each row execute function interno.sincroniza_perfil_cliente_auth();
create trigger auth_users_email_invalida_confirmacao
  after update of email on auth.users for each row execute function interno.sincroniza_perfil_cliente_auth();
insert into public.perfis_clientes(user_id)
  select id from auth.users on conflict (user_id) do nothing;

create function interno.telefone_e164(p_telefone text)
returns text language plpgsql immutable set search_path = '' as $$
declare
  v text;
  digitos text;
begin
  if p_telefone is null or btrim(p_telefone) = '' or p_telefone ~ '[^+0-9() .-]' then
    return null;
  end if;
  v := regexp_replace(btrim(p_telefone), '[() .-]', '', 'g');
  if v ~ '^[+][1-9][0-9]{7,14}$' then return v; end if;
  if v !~ '^[0-9]+$' then return null; end if;
  digitos := v;
  if length(digitos) in (10, 11) then
    return '+55' || digitos;
  elsif left(digitos, 2) = '55' and length(digitos) in (12, 13) then
    return '+' || digitos;
  end if;
  return null;
end
$$;
revoke all on function interno.telefone_e164(text) from public, anon, authenticated, service_role;
grant execute on function interno.telefone_e164(text) to authenticated;

create function public.cliente_atualizar_telefone(p_telefone text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_telefone text := interno.telefone_e164(p_telefone);
begin
  if v_user is null then raise exception 'sessão necessária' using errcode = '42501'; end if;
  if v_telefone is null then raise exception 'telefone inválido' using errcode = '22023'; end if;
  insert into public.perfis_clientes(user_id, telefone)
    values (v_user, v_telefone)
  on conflict (user_id) do update set telefone = excluded.telefone;
  return v_telefone;
exception when unique_violation then
  raise exception 'telefone indisponível' using errcode = '23505';
end
$$;
revoke all on function public.cliente_atualizar_telefone(text) from public, anon, service_role;
grant execute on function public.cliente_atualizar_telefone(text) to authenticated;

create function public.elegibilidade_publicacao()
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_metodo text := auth.jwt() ->> 'observatorio_auth_method';
  v_email text;
  v_email_confirmado_em timestamptz;
  v_confirmado text;
  v_telefone text;
begin
  if v_user is null then return 'email_nao_confirmado'; end if;

  select u.email, u.email_confirmed_at, p.email_confirmado_para, p.telefone
    into v_email, v_email_confirmado_em, v_confirmado, v_telefone
    from auth.users u
    left join public.perfis_clientes p on p.user_id = u.id
   where u.id = v_user;
  if not found or v_email is null then return 'email_nao_confirmado'; end if;
  if v_metodo = 'oauth' then return null; end if;
  if v_metodo is distinct from 'password' then return 'email_nao_confirmado'; end if;
  if v_confirmado is null or
     lower(v_confirmado) is distinct from lower(v_email) or v_email_confirmado_em is null then
    return 'email_nao_confirmado';
  end if;
  if v_telefone is null then return 'telefone_obrigatorio'; end if;
  return null;
end
$$;
revoke all on function public.elegibilidade_publicacao() from public, anon, service_role;
grant execute on function public.elegibilidade_publicacao() to authenticated;

-- Auth chama este hook antes de emitir cada JWT. O evento é assinado/controlado por Supabase Auth.
create function public.observatorio_custom_access_token_hook(event jsonb)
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
     order by (value ->> 'timestamp')::numeric desc
     limit 1;
  end if;
  if v_metodo in ('password', 'oauth') then
    v_claims := jsonb_set(v_claims, '{observatorio_auth_method}', to_jsonb(v_metodo), true);
  else
    v_claims := v_claims - 'observatorio_auth_method';
  end if;

  if v_metodo in ('email/signup', 'email_change', 'magiclink', 'otp') and v_user is not null and v_email is not null then
    update public.perfis_clientes
       set email_confirmado_para = v_email
     where user_id = v_user
       and exists (
         select 1 from auth.users u
          where u.id = v_user and lower(u.email) = v_email and u.email_confirmed_at is not null
       );
  end if;
  return jsonb_build_object('claims', v_claims);
end
$$;
revoke all on function public.observatorio_custom_access_token_hook(jsonb) from public, anon, authenticated, service_role;
grant usage on schema public to supabase_auth_admin;
grant usage on schema auth to supabase_auth_admin;
grant select, update on public.perfis_clientes to supabase_auth_admin;
grant select on auth.users to supabase_auth_admin;
grant execute on function public.observatorio_custom_access_token_hook(jsonb) to supabase_auth_admin;
