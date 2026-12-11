begin;

insert into auth.users(id, email) values
  ('65000000-0000-4000-8000-000000000001', 'dev-035@example.test'),
  ('65000000-0000-4000-8000-000000000002', 'moderador-035@example.test'),
  ('65000000-0000-4000-8000-000000000003', 'dev-sem-fator-035@example.test');
insert into public.administradores(user_id, papel) values
  ('65000000-0000-4000-8000-000000000001', 'dev'),
  ('65000000-0000-4000-8000-000000000002', 'moderador'),
  ('65000000-0000-4000-8000-000000000003', 'dev');
insert into auth.sessions(id, user_id) values
  ('65000000-0000-4000-8000-000000000011', '65000000-0000-4000-8000-000000000001'),
  ('65000000-0000-4000-8000-000000000012', '65000000-0000-4000-8000-000000000003');
insert into auth.mfa_amr_claims(session_id, authentication_method, updated_at)
  values
    ('65000000-0000-4000-8000-000000000011', 'password', clock_timestamp()),
    ('65000000-0000-4000-8000-000000000012', 'password', clock_timestamp());
insert into interno.admin_fatores(user_id, tipo, codigo_hash)
  values ('65000000-0000-4000-8000-000000000001', 'codigo', decode(repeat('35', 32), 'hex'));
insert into interno.admin_seguranca(user_id)
  values
    ('65000000-0000-4000-8000-000000000001'),
    ('65000000-0000-4000-8000-000000000003');
insert into interno.admin_sessoes(session_id, user_id, fator_versao, desafio_versao)
  select s.id, s.user_id, f.versao, e.desafio_versao
    from auth.sessions s
    join interno.admin_fatores f on f.user_id = s.user_id
    join interno.admin_seguranca e on e.user_id = s.user_id;

do $$
declare
  dev uuid := '65000000-0000-4000-8000-000000000001';
  moderador uuid := '65000000-0000-4000-8000-000000000002';
  dev_sem_fator uuid := '65000000-0000-4000-8000-000000000003';
  sessao uuid := '65000000-0000-4000-8000-000000000011';
  sessao_sem_fator uuid := '65000000-0000-4000-8000-000000000012';
  historicos_antes integer;
  historicos_depois integer;
begin
  if has_function_privilege('authenticated', 'interno.admin_exigir_capacidades_serializadas(text[],uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'interno.admin_exigir_capacidades_serializadas(text[],uuid)', 'EXECUTE')
  then raise exception 'helper de lock não pode ser chamado diretamente'; end if;

  perform set_config('request.jwt.claim.sub', dev::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('session_id', sessao, 'aal', 'aal1')::text, true);
  if not interno.admin_tem_capacidade('gerir_sistema') then raise exception 'Dev válido negado'; end if;

  perform public.admin_alterar_papel(moderador, 'consulta_dados');
  if not exists(select 1 from public.administradores where user_id = moderador and papel = 'consulta_dados')
  then raise exception 'papel não foi alterado pela sessão válida'; end if;

  perform set_config('request.jwt.claim.sub', dev_sem_fator::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('session_id', sessao_sem_fator, 'aal', 'aal1')::text, true);
  select count(*)::integer into historicos_antes from public.historico_moderacao;
  begin
    perform public.admin_alterar_papel(moderador, 'moderador');
    raise exception 'sessão sem fator permitiu alterar papel';
  exception when insufficient_privilege then null;
  end;
  select count(*)::integer into historicos_depois from public.historico_moderacao;
  if historicos_depois <> historicos_antes then raise exception 'sessão sem fator gravou histórico'; end if;
  if not exists(select 1 from public.administradores where user_id = moderador and papel = 'consulta_dados')
  then raise exception 'sessão sem fator alterou o papel'; end if;

  perform set_config('request.jwt.claim.sub', dev::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('session_id', sessao, 'aal', 'aal1')::text, true);

  perform public.admin_desativar(moderador);
  if exists(select 1 from public.administradores where user_id = moderador and ativo)
  then raise exception 'conta não foi desativada pela sessão válida'; end if;

  perform public.admin_revogar_sessao();
  select count(*)::integer into historicos_antes from public.historico_moderacao;
  begin
    perform public.admin_alterar_papel(moderador, 'moderador');
    raise exception 'sessão revogada permitiu alterar papel';
  exception when insufficient_privilege then null;
  end;
  select count(*)::integer into historicos_depois from public.historico_moderacao;
  if historicos_depois <> historicos_antes then raise exception 'sessão revogada gravou histórico'; end if;
  if exists(select 1 from public.administradores where user_id = moderador and papel = 'moderador')
  then raise exception 'RPC deixou efeito após revogação'; end if;
end
$$;

rollback;
