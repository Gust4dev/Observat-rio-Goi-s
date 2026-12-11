begin;
do $$
declare v_user uuid := '39000000-0000-0000-0000-000000000099';
begin
  insert into auth.users(id, email) values (v_user, 'dev-sem-fator@example.test');
  insert into public.administradores(user_id, papel) values (v_user, 'dev');
  perform set_config('request.jwt.claim.sub', v_user::text, true);
  if interno.admin_tem_capacidade('gerir_sistema') then
    raise exception '032 precisa manter o acesso administrativo fechado até 033';
  end if;
end $$;

-- Testa as regras de papel e convite isoladamente. A substituição de teste é revertida.
-- A matriz de acesso final usa exclusivamente a implementação real da 033.
create or replace function interno.admin_sessao_autorizada()
returns boolean language sql stable security definer set search_path = '' as $$ select true $$;

do $$
declare
  v_gestor uuid := '39000000-0000-0000-0000-000000000041';
  v_gestor2 uuid := '39000000-0000-0000-0000-000000000042';
  v_dev uuid := '39000000-0000-0000-0000-000000000043';
  v_consulta uuid := '39000000-0000-0000-0000-000000000044';
  v_cliente uuid := '39000000-0000-0000-0000-000000000045';
  v_moderador uuid := '39000000-0000-0000-0000-000000000049';
  v_moderador_ativo uuid := '39000000-0000-0000-0000-000000000050';
  v_convidado1 uuid := '39000000-0000-0000-0000-000000000046';
  v_convidado2 uuid := '39000000-0000-0000-0000-000000000047';
  v_convidado3 uuid := '39000000-0000-0000-0000-000000000048';
  v_convidado4 uuid := '39000000-0000-0000-0000-000000000051';
  v_convidado5 uuid := '39000000-0000-0000-0000-000000000052';
  v_municipio smallint;
  v_categoria smallint;
  v_relato uuid;
  v_relato_legado uuid;
  v_convite uuid;
  v_convite_corrida uuid;
  v_convite_cancelado uuid;
  v_status text;
  v_contato jsonb;
  v_hook jsonb;
  v_convidado record;
  i integer;
begin
  insert into auth.users(id, email, email_confirmed_at) values
    (v_gestor, 'gestor@example.test', now()),
    (v_gestor2, 'gestor2@example.test', now()),
    (v_dev, 'dev@example.test', now()),
    (v_consulta, 'consulta@example.test', now()),
    (v_cliente, 'cliente@example.test', now()),
    (v_moderador, 'moderador@example.test', now()),
    (v_moderador_ativo, 'moderador-ativo@example.test', now()),
    (v_convidado1, 'convite-gestor-inativo@example.test', now()),
    (v_convidado2, 'convite-gestor-demitido@example.test', now()),
    (v_convidado3, 'convite-dev-ativo@example.test', now()),
    (v_convidado4, 'convite-corrida@example.test', now()),
    (v_convidado5, 'convite-cancelado@example.test', now());
  insert into public.administradores(user_id, papel, ativo) values
    (v_gestor, 'gestor', true), (v_gestor2, 'gestor', true),
    (v_dev, 'dev', true), (v_consulta, 'consulta_dados', true),
    (v_moderador, 'moderador', true), (v_moderador_ativo, 'moderador', true);
  update public.administradores set gestor_id = v_gestor2 where user_id = v_moderador_ativo;

  if not interno.papel_tem_capacidade('consulta_dados', 'ler_dados_brutos')
     or interno.papel_tem_capacidade('consulta_dados', 'ler_contatos')
     or interno.papel_tem_capacidade('consulta_dados', 'comentar_relato')
     or not interno.papel_tem_capacidade('moderador', 'ler_contatos')
     or not interno.papel_tem_capacidade('gestor', 'ler_contatos')
     or not interno.papel_tem_capacidade('dev', 'ler_contatos')
     or not interno.papel_tem_capacidade('moderador', 'remover_relato_falso')
     or not interno.papel_tem_capacidade('gestor', 'convidar_moderador')
     or not interno.papel_tem_capacidade('dev', 'gerir_sistema')
     or interno.papel_tem_capacidade('papel_desconhecido', 'gerir_sistema') then
    raise exception 'catálogo canônico ou negação por padrão divergente';
  end if;
  perform set_config('request.jwt.claim.sub', v_consulta::text, false);
  if not public.admin_pode('ler_dados_brutos') or public.admin_pode('convidar_moderador') then
    raise exception 'RPC de capacidade deve seguir a matriz canônica sem duplicar papéis na Edge Function';
  end if;
  perform set_config('request.jwt.claim.sub', v_gestor::text, false);
  if not public.admin_pode('convidar_moderador') or public.admin_pode('gerir_sistema')
     or public.admin_pode('capacidade_desconhecida') then
    raise exception 'RPC de capacidade deve negar ações não concedidas e desconhecidas';
  end if;
  perform set_config('request.jwt.claim.sub', v_moderador::text, false);
  begin
    perform public.admin_reservar_convite('negado-moderador@example.test', gen_random_uuid());
    raise exception 'moderador não pode convidar';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.admin_ajustar_cota_gestor(v_gestor, 10);
    raise exception 'moderador não pode ajustar cotas';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.admin_alterar_papel(v_consulta, 'moderador');
    raise exception 'moderador não pode alterar papéis';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub', v_gestor::text, false);
  begin
    perform public.admin_ajustar_cota_gestor(v_gestor2, 10);
    raise exception 'gestor não pode ajustar a cota de gestores';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.admin_alterar_papel(v_consulta, 'moderador');
    raise exception 'gestor não pode alterar papéis';
  exception when insufficient_privilege then null;
  end;
  if has_function_privilege('anon', 'public.admin_remover_relato_falso(uuid,text)', 'execute')
     or has_function_privilege('anon', 'public.admin_consultar_contato(uuid)', 'execute') then
    raise exception 'anon não pode chamar RPC administrativa';
  end if;
  if has_column_privilege('authenticated', 'public.respostas', 'contato', 'SELECT')
     or has_column_privilege('authenticated', 'public.ocorrencias', 'autor_user_id', 'SELECT')
     or has_column_privilege('authenticated', 'public.historico_moderacao', 'depois', 'SELECT') then
    raise exception 'dados brutos não podem expor contato nem autoria pela API direta';
  end if;

  perform set_config('request.jwt.claim.sub', v_gestor::text, false);
  perform set_config('request.jwt.claims', '{"aal":"aal2","session_id":"39000000-0000-0000-0000-000000000051"}', false);
  if not interno.admin_tem_capacidade('comentar_relato') or not interno.admin_tem_capacidade('convidar_moderador')
     or interno.admin_tem_capacidade('gerir_sistema') then
    raise exception 'capacidades do Gestor incorretas';
  end if;
  for i in 1..5 loop
    select out_id, out_status into v_convite, v_status
      from public.admin_reservar_convite(format('moderador%s@example.test', i),
        ('39000000-0000-0000-0000-' || lpad((100 + i)::text, 12, '0'))::uuid);
    if v_status <> 'reservado' then raise exception 'convite novo precisa reservar vaga'; end if;
  end loop;
  select out_id into v_convite from public.admin_reservar_convite(
    'moderador1@example.test', '39000000-0000-0000-0000-000000010101'::uuid);
  if (select count(*) from public.admin_convites where gestor_id = v_gestor and status = 'reservado') <> 5 then
    raise exception 'convite duplicado por e-mail não deve reservar vaga adicional';
  end if;
  begin
    perform public.admin_reservar_convite('outro-email@example.test', '39000000-0000-0000-0000-000000000101'::uuid);
    raise exception 'chave de idempotência não pode ser reutilizada para outro e-mail';
  exception when unique_violation then null;
  end;
  begin
    perform public.admin_reservar_convite('sexto@example.test', '39000000-0000-0000-0000-000000010106'::uuid);
    raise exception 'Gestor não pode superar cinco vagas';
  exception when check_violation then null;
  end;
  update public.admin_convites set expira_em = now() - interval '1 second'
    where gestor_id = v_gestor and email = 'moderador1@example.test';
  select out_status into v_status from public.admin_reservar_convite(
    'moderador1@example.test', '39000000-0000-0000-0000-000000010107'::uuid);
  if v_status <> 'reservado' or not exists(select 1 from public.admin_convites where gestor_id = v_gestor and email = 'moderador1@example.test' and status = 'expirado') then
    raise exception 'convite expirado após sete dias deve liberar vaga e e-mail';
  end if;

  perform set_config('request.jwt.claim.sub', v_dev::text, false);
  perform public.admin_ajustar_cota_gestor(v_gestor2, 0);
  if not exists(select 1 from public.administradores where user_id = v_moderador_ativo and ativo and papel = 'moderador') then
    raise exception 'reduzir cota não pode remover moderadores ativos';
  end if;
  perform set_config('request.jwt.claim.sub', v_gestor2::text, false);
  begin
    perform public.admin_reservar_convite('cota-esgotada@example.test', gen_random_uuid());
    raise exception 'cota abaixo do uso precisa bloquear novos convites';
  exception when check_violation then null;
  end;
  perform set_config('request.jwt.claim.sub', v_dev::text, false);
  perform public.admin_ajustar_cota_gestor(v_gestor2, 2500);
  if (select max_moderadores from public.admin_cotas_gestor where gestor_id = v_gestor2) <> 2500 then
    raise exception 'Dev não deve ter teto de mil moderadores';
  end if;
  insert into public.admin_convites(gestor_id, auth_user_id, email, idempotency_key, status) values
    (v_gestor, v_convidado1, 'convite-gestor-inativo@example.test', gen_random_uuid(), 'enviado'),
    (v_gestor2, v_convidado2, 'convite-gestor-demitido@example.test', gen_random_uuid(), 'enviado'),
    (v_dev, v_convidado3, 'convite-dev-ativo@example.test', gen_random_uuid(), 'enviado');
  insert into public.administradores(user_id, papel, ativo, gestor_id) values
    (v_convidado1, 'moderador', false, v_gestor), (v_convidado2, 'moderador', false, v_gestor2),
    (v_convidado3, 'moderador', false, v_dev);
  update public.administradores a set convite_pendente_id = i.id
    from public.admin_convites i where i.auth_user_id = a.user_id and i.status = 'enviado';
  begin
    perform public.admin_alterar_papel(v_gestor2, 'dev');
    raise exception 'Dev não pode ser provisionado pela aplicação';
  exception when invalid_parameter_value then null;
  end;
  perform public.admin_alterar_papel(v_gestor2, 'moderador');
  if (select papel from public.administradores where user_id = v_gestor2) <> 'moderador' then
    raise exception 'Dev deve conseguir alterar papéis';
  end if;
  perform public.admin_desativar(v_gestor);
  for v_convidado in
    select id, email from auth.users where id in (v_convidado1, v_convidado2)
  loop
    set local role supabase_auth_admin;
    v_hook := public.observatorio_custom_access_token_hook(jsonb_build_object(
      'user_id', v_convidado.id, 'authentication_method', 'oauth',
      'claims', jsonb_build_object('email', v_convidado.email)
    ));
    reset role;
    if v_hook #>> '{claims,observatorio_auth_method}' is distinct from 'oauth'
       or v_hook #>> '{claims,email}' is distinct from v_convidado.email then
      raise exception 'recusa de convite deve preservar login de cliente';
    end if;
    if not exists (select 1 from public.admin_convites where auth_user_id = v_convidado.id and status = 'cancelado')
       or exists (select 1 from public.administradores where user_id = v_convidado.id and ativo) then
      raise exception 'convite de ex-gestor não pode ativar administrador';
    end if;
  end loop;
  set local role supabase_auth_admin;
  v_hook := public.observatorio_custom_access_token_hook(jsonb_build_object(
    'user_id', v_convidado3, 'authentication_method', 'password',
    'claims', jsonb_build_object('email', 'convite-dev-ativo@example.test')
  ));
  reset role;
  if not exists (select 1 from public.admin_convites where auth_user_id = v_convidado3 and status = 'aceito')
     or not exists (select 1 from public.administradores where user_id = v_convidado3 and ativo) then
    raise exception 'convite de Dev ativo deve continuar aceito';
  end if;
  perform set_config('request.jwt.claim.sub', v_dev::text, false);
  select out_id into v_convite_corrida from public.admin_reservar_convite(
    'convite-corrida@example.test', '39000000-0000-0000-0000-000000000151'::uuid);
  set local role supabase_auth_admin;
  v_hook := public.observatorio_custom_access_token_hook(jsonb_build_object(
    'user_id', v_convidado4, 'authentication_method', 'invite',
    'claims', jsonb_build_object('email', 'convite-corrida@example.test')
  ));
  reset role;
  if not exists (select 1 from public.admin_convites where id = v_convite_corrida
      and auth_user_id = v_convidado4 and status = 'aceito')
     or not exists (select 1 from public.administradores where user_id = v_convidado4
      and ativo and papel = 'moderador' and gestor_id = v_dev and convite_pendente_id is null) then
    raise exception 'Auth Hook deve aceitar convite reservado se o link for aberto antes da finalização HTTP';
  end if;
  perform set_config('request.jwt.claim.sub', v_dev::text, false);
  perform public.admin_finalizar_convite(v_convite_corrida, v_convidado4);
  select out_id into v_convite_cancelado from public.admin_reservar_convite(
    'convite-cancelado@example.test', '39000000-0000-0000-0000-000000000152'::uuid);
  perform public.admin_finalizar_convite(v_convite_cancelado, v_convidado5);
  perform public.admin_desativar(v_convidado5);
  if not exists (select 1 from public.admin_convites where id = v_convite_cancelado and status = 'cancelado')
     or exists (select 1 from public.administradores where user_id = v_convidado5) then
    raise exception 'desativar vaga pendente deve cancelar convite e remover placeholder na mesma transação';
  end if;
  set local role supabase_auth_admin;
  v_hook := public.observatorio_custom_access_token_hook(jsonb_build_object(
    'user_id', v_convidado5, 'authentication_method', 'invite',
    'claims', jsonb_build_object('email', 'convite-cancelado@example.test')
  ));
  reset role;
  if exists (select 1 from public.administradores where user_id = v_convidado5 and ativo) then
    raise exception 'link de convite cancelado não pode restaurar o acesso administrativo';
  end if;
  set local role supabase_auth_admin;
  v_hook := public.observatorio_custom_access_token_hook(jsonb_build_object(
    'user_id', v_cliente, 'authentication_method', 'magiclink',
    'claims', jsonb_build_object('email', 'cliente@example.test')
  ));
  reset role;
  if (select email_confirmado_para from public.perfis_clientes where user_id = v_cliente) is distinct from 'cliente@example.test' then
    raise exception 'hook ativo após 032 precisa guardar confirmação para sessão por senha';
  end if;

  insert into public.municipios(ibge_codigo, nome, slug)
    values (5200002, 'Município admin', 'municipio-admin') on conflict (ibge_codigo) do update set nome = excluded.nome returning id into v_municipio;
  insert into public.categorias(slug, nome)
    values ('admin-contato', 'Contato admin') on conflict (slug) do update set nome = excluded.nome returning id into v_categoria;
  perform set_config('request.jwt.claim.sub', v_cliente::text, false);
  perform set_config('request.jwt.claims', '{"observatorio_auth_method":"oauth"}', false);
  select out_id into v_relato from public.registrar_ocorrencia(
    v_municipio, v_categoria, 'Relato para consulta auditada',
    'Descrição de relato para verificar acesso de contato administrativo.', true,
    null, null, false, null, 'publicado', null,
    '49000000-0000-0000-0000-000000000052', null);
  update public.perfis_clientes set telefone = '+5562999000000' where user_id = v_cliente;
  perform set_config('request.jwt.claim.sub', v_consulta::text, false);
  begin
    perform public.admin_consultar_contato(v_relato);
    raise exception 'Consulta não pode ler contatos';
  exception when insufficient_privilege then null;
  end;
  if exists(select 1 from public.auditoria_consulta_contato where admin_id = v_consulta and ocorrencia_id = v_relato) then
    raise exception 'contato negado não deve gerar auditoria de consulta realizada';
  end if;
  perform set_config('request.jwt.claim.sub', v_gestor2::text, false);
  v_contato := public.admin_consultar_contato(v_relato);
  if v_contato->>'email' <> 'cliente@example.test' or v_contato->>'telefone' <> '+5562999000000'
     or not exists(select 1 from public.auditoria_consulta_contato where admin_id = v_gestor2 and ocorrencia_id = v_relato) then
    raise exception 'consulta de contato precisa retornar e auditar os dados';
  end if;

  insert into public.ocorrencias(protocolo, municipio_id, categoria_id, titulo, descricao)
    values ('OG-26-9998', v_municipio, v_categoria, 'Relato legado sem conta',
      'Relato anterior à autoria de cliente, com contato privado preservado.') returning id into v_relato_legado;
  insert into public.contatos_privados(ocorrencia_id, nome, whatsapp, consentimento_atualizacoes,
      consentimento_em, consentimento_versao)
    values (v_relato_legado, 'Contato legado', '+5562999888777', true, now(), 'teste');
  v_contato := public.admin_consultar_contato(v_relato_legado);
  if v_contato->>'email' is not null or v_contato #>> '{contato_relato,telefone}' is distinct from '+5562999888777' then
    raise exception 'relatos legados devem expor contato do relato sem exigir conta vinculada';
  end if;

  begin
    update public.auditoria_consulta_contato set consultado_em = clock_timestamp()
      where ocorrencia_id = v_relato;
    raise exception 'auditoria de consulta não pode ser editada diretamente';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub', v_cliente::text, false);
  delete from auth.users where id = v_cliente;
  if not exists(select 1 from public.auditoria_consulta_contato where ocorrencia_id = v_relato and cliente_id is null
      and consultado_em < clock_timestamp())
     or not exists(select 1 from public.auditoria_consulta_contato where ocorrencia_id = v_relato_legado and cliente_id is null) then
    raise exception 'excluir conta deve manter auditoria e remover apenas o vínculo do cliente';
  end if;
end
$$;
rollback;
