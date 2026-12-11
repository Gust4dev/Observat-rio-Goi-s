begin;
insert into auth.users(id, email) values
  ('53000000-0000-4000-8000-000000000001', 'dev-033@example.test'),
  ('53000000-0000-4000-8000-000000000002', 'mod-033@example.test'),
  ('53000000-0000-4000-8000-000000000003', 'totp-033@example.test'),
  ('53000000-0000-4000-8000-000000000004', 'dev-recuperacao-033@example.test');
insert into public.administradores(user_id, papel) values
  ('53000000-0000-4000-8000-000000000001', 'dev'),
  ('53000000-0000-4000-8000-000000000002', 'moderador'),
  ('53000000-0000-4000-8000-000000000003', 'consulta_dados'),
  ('53000000-0000-4000-8000-000000000004', 'dev');
insert into auth.sessions(id, user_id) values
  ('53000000-0000-4000-8000-000000000011', '53000000-0000-4000-8000-000000000001'),
  ('53000000-0000-4000-8000-000000000012', '53000000-0000-4000-8000-000000000002'),
  ('53000000-0000-4000-8000-000000000013', '53000000-0000-4000-8000-000000000002'),
  ('53000000-0000-4000-8000-000000000014', '53000000-0000-4000-8000-000000000003'),
  ('53000000-0000-4000-8000-000000000015', '53000000-0000-4000-8000-000000000004');
insert into auth.mfa_amr_claims(session_id, authentication_method, updated_at)
select id, 'password', clock_timestamp() from auth.sessions where id::text like '53000000-%';
insert into auth.mfa_factors(id, user_id, factor_type, status) values
  ('53000000-0000-4000-8000-000000000021', '53000000-0000-4000-8000-000000000003', 'totp', 'verified');
update auth.sessions set factor_id = '53000000-0000-4000-8000-000000000021', aal = 'aal2'
where id = '53000000-0000-4000-8000-000000000014';
insert into auth.mfa_amr_claims(session_id, authentication_method, updated_at) values
  ('53000000-0000-4000-8000-000000000014', 'totp', '2026-01-01 00:00:00+00');

do $$
declare
  dev uuid := '53000000-0000-4000-8000-000000000001';
  moderador uuid := '53000000-0000-4000-8000-000000000002';
  sessao_dev uuid := '53000000-0000-4000-8000-000000000011';
  sessao_mod uuid := '53000000-0000-4000-8000-000000000012';
  sessao_mod_nova uuid := '53000000-0000-4000-8000-000000000013';
  agora timestamptz := clock_timestamp();
  codigo text;
  codigo_novo text;
  amostra record;
begin
  perform set_config('request.jwt.claim.sub', dev::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('session_id', sessao_dev, 'aal', 'aal1')::text, true);
  if interno.admin_tem_capacidade('gerir_sistema') then raise exception 'Dev sem fator'; end if;
  if public.admin_verificar_totp() then raise exception 'AAL1 aceito como TOTP'; end if;
  codigo := public.admin_ativar_codigo();
  if codigo is null or length(codigo) <> 32 or not interno.admin_tem_capacidade('gerir_sistema') then
    raise exception 'falha ao ativar código';
  end if;
  begin
    perform public.admin_ativar_codigo();
    raise exception 'código exibido novamente';
  exception when insufficient_privilege then null;
  end;
  if exists (select from interno.admin_fatores f where f.codigo_hash = convert_to(codigo, 'UTF8')) then
    raise exception 'código gravado em texto puro';
  end if;
  if not exists (
    select from public.historico_moderacao
     where admin_id = dev and acao = 'admin_fator_ativado'
       and antes is null and motivo is null
       and depois = jsonb_build_object('tipo', 'codigo')
       and depois->>'codigo' is null and depois->>'segredo' is null
  ) then
    raise exception 'ativação precisa ser auditada sem registrar o código ou segredo';
  end if;

  perform set_config('request.jwt.claim.sub', moderador::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('session_id', sessao_mod, 'aal', 'aal1')::text, true);
  codigo := public.admin_ativar_codigo();

  perform set_config('request.jwt.claim.sub', dev::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('session_id', sessao_dev, 'aal', 'aal1')::text, true);
  codigo_novo := public.admin_rotacionar_codigo(moderador);

  perform set_config('request.jwt.claim.sub', moderador::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('session_id', sessao_mod, 'aal', 'aal1')::text, true);
  if interno.admin_tem_capacidade('comentar_relato') or public.admin_verificar_codigo(codigo) then
    raise exception 'fator antigo continuou válido';
  end if;
  for tentativa in 1..4 loop
    if public.admin_verificar_codigo(codigo) then raise exception 'código inválido aceito'; end if;
  end loop;
  if public.admin_verificar_codigo(codigo_novo) then raise exception 'limite de tentativas ignorado'; end if;
  update interno.admin_seguranca set tentativas_janela = agora - interval '6 minutes' where user_id = moderador;
  if not public.admin_verificar_codigo(codigo_novo) then raise exception 'código rotacionado recusado'; end if;
  if not exists (
    select from public.historico_moderacao
     where admin_id = moderador and acao = 'admin_fator_verificado'
       and antes is null and motivo is null
       and depois = jsonb_build_object('tipo', 'codigo')
  ) or not exists (
    select from public.historico_moderacao
     where admin_id = moderador and acao = 'admin_fator_recusado'
       and antes is null and motivo is null
       and depois = jsonb_build_object('tipo', 'codigo')
       and depois->>'codigo' is null and depois->>'segredo' is null
  ) then
    raise exception 'verificação e recusa precisam ser auditadas sem registrar códigos';
  end if;

  -- A escalada fica desligada até aprovação explícita de um limiar.
  for requisicao in 1..130 loop
    perform interno.admin_contar_requisicao(moderador, agora + interval '30 minutes');
  end loop;
  select * into amostra from interno.admin_seguranca where user_id = moderador;
  if amostra.episodios <> 0 or amostra.bloqueado_ate is not null or amostra.desafio_versao <> 0 then
    raise exception 'escalada automática não deve iniciar sem limiar aprovado';
  end if;

  -- Fixture local ativa limiar 2 só para exercitar os dois desafios e o bloqueio no terceiro.
  update interno.configuracao_abuso_admin set limite_solicitacoes_por_minuto = 2 where singleton;
  for minuto in 0..2 loop
    for requisicao in 1..3 loop
      perform interno.admin_contar_requisicao(moderador, agora + (minuto * interval '1 minute'));
    end loop;
    select * into amostra from interno.admin_seguranca where user_id = moderador;
    if amostra.episodios <> minuto + 1 then raise exception 'episódio duplicado ou ignorado'; end if;
    if minuto < 2 then
      if interno.admin_tem_capacidade('comentar_relato') then raise exception 'fator antigo superou desafio'; end if;
      if not public.admin_verificar_codigo(codigo_novo) then raise exception 'desafio recusou fator válido'; end if;
    end if;
  end loop;
  if amostra.bloqueado_ate is distinct from agora + interval '1 day 2 minutes'
     or interno.admin_tem_capacidade('comentar_relato') then raise exception 'bloqueio não aplicado'; end if;
  perform set_config('request.jwt.claims', jsonb_build_object(
    'session_id', sessao_mod, 'aal', 'aal1', 'observatorio_auth_method', 'oauth')::text, true);
  if public.elegibilidade_publicacao() is not null then raise exception 'bloqueio atingiu acesso de cliente'; end if;
  begin
    perform public.admin_comentar_relato(gen_random_uuid(), 'comentário bloqueado');
    raise exception 'RPC não aplicou o bloqueio';
  exception when insufficient_privilege then null;
  end;
  perform interno.admin_contar_requisicao(moderador, agora + interval '25 hours');
  select * into amostra from interno.admin_seguranca where user_id = moderador;
  if amostra.episodios <> 0 or amostra.bloqueado_ate is not null then raise exception 'expiração não limpou sequência'; end if;
  if not public.admin_verificar_codigo(codigo_novo) then raise exception 'fator recusado após expiração'; end if;
  perform public.admin_revogar_sessao();
  if interno.admin_tem_capacidade('comentar_relato') or public.admin_verificar_codigo(codigo_novo) then
    raise exception 'sessão revogada permitiu uso';
  end if;

  perform set_config('request.jwt.claims', jsonb_build_object('session_id', sessao_mod_nova, 'aal', 'aal1')::text, true);
  if not public.admin_verificar_codigo(codigo_novo) then raise exception 'nova sessão recusada'; end if;
  delete from auth.sessions where id = sessao_mod_nova;
  if interno.admin_tem_capacidade('comentar_relato') then raise exception 'sessão Auth removida ainda tem acesso'; end if;
  perform set_config('request.jwt.claim.sub', dev::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('session_id', sessao_dev, 'aal', 'aal1')::text, true);
  update public.administradores set ativo = false where user_id = dev;
  if interno.admin_tem_capacidade('gerir_sistema') then raise exception 'papel revogado ainda tem acesso'; end if;
  update public.administradores set ativo = true where user_id = dev;
  if interno.admin_tem_capacidade('gerir_sistema') then raise exception 'sessão antiga reativada'; end if;
  if has_function_privilege('anon', 'public.admin_ativar_codigo()', 'EXECUTE')
     or has_function_privilege('authenticated', 'interno.admin_contar_requisicao(uuid,timestamptz)', 'EXECUTE')
     or has_table_privilege('authenticated', 'interno.admin_fatores', 'SELECT')
     or has_table_privilege('authenticated', 'interno.configuracao_abuso_admin', 'SELECT,INSERT,UPDATE,DELETE')
  then raise exception 'privilégios diretos nos fatores ou na contagem'; end if;
end
$$;

insert into storage.objects(bucket_id, name) values ('imagens-quarentena', 'migracao-033-privada.jpg');
set local role authenticated;
do $$
declare
  conta uuid := '53000000-0000-4000-8000-000000000003';
  sessao uuid := '53000000-0000-4000-8000-000000000014';
begin
  perform set_config('request.jwt.claim.sub', conta::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('session_id', sessao, 'aal', 'aal2')::text, true);
  if public.admin_verificar_totp() then raise exception 'AAL2 sem prova TOTP aceito'; end if;
  if exists (select from storage.objects where name = 'migracao-033-privada.jpg')
  then raise exception 'Storage expôs objeto sem fator'; end if;
  perform set_config('request.jwt.claims', jsonb_build_object(
    'session_id', sessao, 'aal', 'aal2', 'amr', jsonb_build_array(jsonb_build_object(
      'method', 'totp', 'timestamp', extract(epoch from timestamptz '2026-01-01 00:00:00+00')::bigint
    )))::text, true);
  if not public.admin_verificar_totp() then raise exception 'TOTP válido recusado'; end if;
  if not interno.admin_tem_capacidade('ler_dados_brutos') then raise exception 'TOTP não autorizou sessão'; end if;
  if not exists (select from storage.objects where name = 'migracao-033-privada.jpg')
  then raise exception 'Storage recusou consulta autenticada'; end if;
  if public.admin_verificar_codigo(repeat('a', 32)) then raise exception 'conta TOTP aceitou código'; end if;
end
$$;
reset role;
do $$
begin
  if not exists (
    select from public.historico_moderacao
     where admin_id = '53000000-0000-4000-8000-000000000003'
       and acao = 'admin_fator_verificado'
       and antes is null and motivo is null
       and depois = jsonb_build_object('tipo', 'totp')
  ) then
    raise exception 'prova TOTP precisa ser auditada sem registrar seu valor';
  end if;
end
$$;

do $$
declare
  alvo uuid := '53000000-0000-4000-8000-000000000003';
  dev uuid := '53000000-0000-4000-8000-000000000004';
  sessao_alvo uuid := '53000000-0000-4000-8000-000000000014';
  sessao_dev uuid := '53000000-0000-4000-8000-000000000015';
  nova_sessao uuid := '53000000-0000-4000-8000-000000000016';
  fator uuid := '53000000-0000-4000-8000-000000000021';
  jwt_alvo text := current_setting('request.jwt.claims');
begin
  begin
    perform public.admin_iniciar_recuperacao_totp(alvo);
    raise exception 'não Dev iniciou recuperação';
  exception when insufficient_privilege then null;
  end;
  if has_function_privilege('authenticated', 'public.admin_finalizar_recuperacao_totp(uuid,uuid)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.admin_finalizar_recuperacao_totp(uuid,uuid)', 'EXECUTE')
  then raise exception 'finalização deve ser exclusiva do serviço'; end if;

  perform set_config('request.jwt.claim.sub', dev::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('session_id', sessao_dev, 'aal', 'aal1')::text, true);
  begin
    perform public.admin_iniciar_recuperacao_totp(alvo);
    raise exception 'Dev com sessão sem fator iniciou recuperação';
  exception when insufficient_privilege then null;
  end;
  perform public.admin_ativar_codigo();
  if public.admin_iniciar_recuperacao_totp(alvo) is distinct from fator
     or public.admin_iniciar_recuperacao_totp(alvo) is distinct from fator
  then raise exception 'recuperação não fixou fator e alvo'; end if;
  if public.admin_finalizar_recuperacao_totp(alvo, fator)
  then raise exception 'finalização aceitou fator ainda existente no Auth'; end if;

  perform set_config('request.jwt.claim.sub', alvo::text, true);
  perform set_config('request.jwt.claims', jwt_alvo, true);
  if public.admin_verificar_totp() or interno.admin_tem_capacidade('ler_dados_brutos')
  then raise exception 'sessão anterior acessou durante a recuperação'; end if;
  if not exists (select 1 from interno.admin_sessoes where session_id = sessao_alvo and revogada_em is not null)
  then raise exception 'sessão original não foi revogada localmente'; end if;

  -- Simula a exclusão confirmada pela API de administração do Supabase.
  delete from auth.mfa_factors where id = fator;
  if not public.admin_finalizar_recuperacao_totp(alvo, fator)
  then raise exception 'não concluiu após a exclusão do fator no Auth'; end if;

  insert into auth.sessions(id, user_id) values (nova_sessao, alvo);
  insert into auth.mfa_amr_claims(session_id, authentication_method, updated_at)
    values (nova_sessao, 'password', clock_timestamp());
  perform set_config('request.jwt.claims', jsonb_build_object('session_id', nova_sessao, 'aal', 'aal1')::text, true);
  if interno.admin_tem_capacidade('ler_dados_brutos') or public.admin_estado_sessao()->>'fator' is not null
  then raise exception 'nova sessão não exigiu novo fator'; end if;
  perform public.admin_ativar_codigo();
  if not interno.admin_tem_capacidade('ler_dados_brutos')
  then raise exception 'não permitiu cadastrar novo fator'; end if;
end $$;
rollback;
