-- Após 034, combina ACLs e RLS reais com a configuração de sessão da 033.
begin;
do $$
declare
  v_cliente uuid := '53000000-0000-4000-8000-000000000101';
  v_consulta uuid := '53000000-0000-4000-8000-000000000102';
  v_moderador uuid := '53000000-0000-4000-8000-000000000103';
  v_dev uuid := '53000000-0000-4000-8000-000000000104';
  v_gestor uuid := '53000000-0000-4000-8000-000000000105';
  v_municipio smallint;
  v_categoria smallint;
  v_relato uuid;
  v_relato_moderador uuid;
  v_relato_gestor uuid;
  v_relato_dev uuid;
  v_sessao uuid;
  v_papel text;
  v_user uuid;
  r record;
begin
  for r in select u.rol, t.relacao, p.privilegio
    from (values ('anon'), ('authenticated')) u(rol)
    cross join (values ('public.ocorrencias'), ('public.respostas'), ('public.comentarios_relato'), ('public.historico_moderacao'),
      ('public.contatos_privados'), ('public.auditoria_consulta_contato'), ('public.confirmacoes'),
      ('public.remocoes_relato'), ('public.outbox_notificacoes'), ('public.admin_convites')) t(relacao)
    cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) p(privilegio)
  loop
    if has_table_privilege(r.rol, r.relacao, r.privilegio) then
      raise exception 'privilégio de tabela inesperado: % % %', r.rol, r.privilegio, r.relacao;
    end if;
  end loop;
  for r in select u.rol, t.relacao, t.coluna
    from (values ('anon'), ('authenticated')) u(rol)
    cross join (values ('public.ocorrencias', 'autor_user_id'), ('public.respostas', 'contato'),
      ('public.historico_moderacao', 'antes'), ('public.historico_moderacao', 'depois'),
      ('public.contatos_privados', 'whatsapp'), ('public.auditoria_consulta_contato', 'cliente_id'),
      ('public.remocoes_relato', 'motivo_privado'), ('public.outbox_notificacoes', 'destinatario')) t(relacao, coluna)
  loop
    if has_column_privilege(r.rol, r.relacao, r.coluna, 'SELECT,INSERT,UPDATE,REFERENCES') then
      raise exception 'privilégio de coluna inesperado: % %.%', r.rol, r.relacao, r.coluna;
    end if;
  end loop;
  if has_column_privilege('anon', 'storage.objects', 'name', 'SELECT') or
     has_table_privilege('authenticated', 'storage.objects', 'UPDATE,DELETE') or
     has_schema_privilege('anon', 'interno', 'USAGE') or
     has_schema_privilege('authenticated', 'public', 'CREATE') or
     has_sequence_privilege('authenticated', 'public.respostas_id_seq', 'SELECT,USAGE,UPDATE') or
     has_function_privilege('authenticated', 'interno.exige_admin(public.papel_admin)', 'EXECUTE')
  then raise exception 'restaram grants legados de Storage, schema, sequência ou rotina interna'; end if;

  if not has_column_privilege('authenticated', 'public.ocorrencias', 'id', 'SELECT') or
     not has_table_privilege('anon', 'public.v_ocorrencias_publicas', 'SELECT') or
     not has_function_privilege('anon', 'public.acompanhar_ocorrencia(uuid)', 'EXECUTE') or
     not has_function_privilege('authenticated', 'public.admin_remover_relato_falso(uuid,text)', 'EXECUTE')
  then raise exception 'faltam permissões explícitas para operações aprovadas'; end if;
  if exists(
    select 1 from pg_policy p join pg_class c on c.oid = p.polrelid
    where p.polname in ('admin_le', 'gestor_le', 'comentarios_de_relato_publicado', 'observatorio_objetos_publicos')
      and c.relname in ('ocorrencias', 'imagens', 'atualizacoes', 'denuncias', 'respostas',
        'historico_moderacao', 'motivos_remocao', 'comentarios_relato', 'objects')
  ) then raise exception 'política legada permaneceu ativa'; end if;

  insert into auth.users(id,email) values
    (v_cliente, 'cliente-acl@example.test'), (v_consulta, 'consulta-acl@example.test'),
    (v_moderador, 'moderador-acl@example.test'), (v_dev, 'dev-acl@example.test'),
    (v_gestor, 'gestor-acl@example.test');
  insert into public.administradores(user_id,papel) values
    (v_consulta, 'consulta_dados'), (v_moderador, 'moderador'),
    (v_dev, 'dev'), (v_gestor, 'gestor');
  insert into public.municipios(ibge_codigo,nome,slug)
    values (5299998, 'Município ACL', 'municipio-acl')
    on conflict (ibge_codigo) do update set nome = excluded.nome returning id into v_municipio;
  insert into public.categorias(slug,nome) values ('categoria-acl', 'Categoria ACL')
    on conflict (slug) do update set nome = excluded.nome returning id into v_categoria;

  perform set_config('request.jwt.claim.sub', v_cliente::text, true);
  perform set_config('request.jwt.claims', '{"observatorio_auth_method":"oauth"}', true);
  set local role authenticated;
  select out_id into v_relato from public.registrar_ocorrencia(
    v_municipio, v_categoria, 'Relato da matriz ACL',
    'Descrição da ocorrência para teste de controle de acesso.', true,
    null, null, false, null, 'publicado', null, gen_random_uuid(), null);
  if v_relato is null then raise exception 'conta do cliente não publicou'; end if;
  if exists(select id from public.ocorrencias where id = v_relato) then
    raise exception 'cliente leu tabela administrativa';
  end if;
  begin
    perform public.admin_comentar_relato(v_relato, 'Sem autorização');
    raise exception 'cliente comentou por RPC administrativa';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.comentarios_relato(ocorrencia_id, admin_id, texto)
      values (v_relato, v_cliente, 'Escrita direta de cliente');
    raise exception 'cliente escreveu comentário diretamente na tabela';
  exception when insufficient_privilege then null;
  end;
  reset role;
  if not exists(select 1 from public.ocorrencias where id = v_relato and autor_user_id = v_cliente) then
    raise exception 'publicação não registrou autoria privada';
  end if;
  insert into public.respostas(ocorrencia_id, autor_vinculo, contato, texto)
   values (v_relato, 'Órgão de teste', 'privado-acl@example.test', 'Manifestação da matriz ACL.');
  insert into public.comentarios_relato(ocorrencia_id, admin_id, texto)
   values (v_relato, v_moderador, 'Comentário público de fixture ACL');
  insert into storage.objects(bucket_id, name) values ('imagens-quarentena', 'fixture-acl.jpg');

  set local role authenticated;
  select out_id into v_relato_moderador from public.registrar_ocorrencia(
    v_municipio, v_categoria, 'Remoção do moderador',
    'Relato separado para testar a capacidade de remoção do moderador.', true,
    null, null, false, null, 'publicado', null, gen_random_uuid(), null);
  select out_id into v_relato_gestor from public.registrar_ocorrencia(
    v_municipio, v_categoria, 'Remoção do gestor',
    'Relato separado para testar a capacidade de remoção do gestor.', true,
    null, null, false, null, 'publicado', null, gen_random_uuid(), null);
  select out_id into v_relato_dev from public.registrar_ocorrencia(
    v_municipio, v_categoria, 'Remoção do Dev',
    'Relato separado para testar a capacidade de remoção do Dev.', true,
    null, null, false, null, 'publicado', null, gen_random_uuid(), null);
  reset role;

  set local role authenticated;
  if not exists(select 1 from public.v_comentarios_publicos
     where ocorrencia_id = v_relato and texto = 'Comentário público de fixture ACL') then
    raise exception 'cliente não conseguiu ler comentário público';
  end if;
  reset role;

  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  if not exists(select from public.v_ocorrencias_publicas where id = v_relato)
     or not exists(select from public.acompanhar_ocorrencia(v_relato)) then
    raise exception 'acompanhamento anônimo perdeu projeções públicas';
  end if;
  if not exists(select 1 from public.v_comentarios_publicos
     where ocorrencia_id = v_relato and texto = 'Comentário público de fixture ACL') then
    raise exception 'visitante não conseguiu ler comentário público';
  end if;
  begin
    insert into public.comentarios_relato(ocorrencia_id, admin_id, texto)
      values (v_relato, null, 'Escrita direta de visitante');
    raise exception 'visitante escreveu comentário diretamente na tabela';
  exception when insufficient_privilege then null;
  end;
  begin
    perform id from public.ocorrencias where id = v_relato;
    raise exception 'visitante leu tabela privada';
  exception when insufficient_privilege then null;
  end;
  reset role;

  for v_user, v_papel in
    select user_id, papel from public.administradores where user_id in (v_consulta, v_moderador, v_gestor, v_dev)
     order by (papel = 'dev'), user_id
  loop
    insert into auth.sessions(id, user_id) values (gen_random_uuid(), v_user) returning id into v_sessao;
    insert into auth.mfa_amr_claims(session_id, authentication_method, updated_at)
      values (v_sessao, 'password', clock_timestamp());
    perform set_config('request.jwt.claim.sub', v_user::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('session_id', v_sessao, 'aal', 'aal1')::text, true);
    set local role authenticated;
    if exists(select id from public.ocorrencias where id = v_relato)
       or exists(select name from storage.objects where name = 'fixture-acl.jpg') then
      raise exception 'admin % leu dados antes de verificar fator', v_papel;
    end if;
    begin
      perform public.admin_consultar_contato(v_relato);
      raise exception 'admin % consultou contato sem fator', v_papel;
    exception when insufficient_privilege then null;
    end;
    perform public.admin_ativar_codigo();
    if not exists(select id from public.ocorrencias where id = v_relato) then
      raise exception 'admin verificado % perdeu leitura aprovada', v_papel;
    end if;
    if (v_papel in ('consulta_dados', 'dev')) is distinct from
       exists(select id from public.respostas where ocorrencia_id = v_relato)
       or (v_papel in ('consulta_dados', 'dev')) is distinct from
       exists(select name from storage.objects where name = 'fixture-acl.jpg') then
      raise exception 'RLS de dados brutos ou Storage diverge para %', v_papel;
    end if;
    if v_papel = 'consulta_dados' then
      begin
        perform public.admin_consultar_contato(v_relato);
        raise exception 'Consulta leu contato com segundo fator';
      exception when insufficient_privilege then null;
      end;
      begin
        perform public.admin_comentar_relato(v_relato, 'Consulta não comenta');
        raise exception 'Consulta comentou via RPC';
      exception when insufficient_privilege then null;
      end;
    else
      if public.admin_consultar_contato(v_relato)->>'email' is distinct from 'cliente-acl@example.test' then
        raise exception 'admin % perdeu a consulta auditada', v_papel;
      end if;
      perform public.admin_comentar_relato(v_relato, 'Comentário administrativo ACL');
    end if;
    if v_papel = 'moderador' then
      perform public.admin_remover_relato_falso(v_relato_moderador, 'Motivo do moderador');
    elsif v_papel = 'gestor' then
      perform public.admin_remover_relato_falso(v_relato_gestor, 'Motivo do gestor');
    end if;
    if v_papel = 'dev' then
      perform public.admin_remover_relato_falso(v_relato_dev, 'Motivo do Dev');
      perform public.admin_remover_relato_falso(v_relato, 'Motivo reservado ao autor');
    end if;
    perform public.admin_revogar_sessao();
    if exists(select id from public.ocorrencias where id = v_relato)
       or exists(select name from storage.objects where name = 'fixture-acl.jpg') then
      raise exception 'admin % acessou dados com sessão revogada', v_papel;
    end if;
    reset role;
  end loop;
  if (select count(*) from public.auditoria_consulta_contato where ocorrencia_id = v_relato) <> 3 then
    raise exception 'consultas permitidas precisam de auditoria';
  end if;
  perform set_config('request.jwt.claim.sub', v_cliente::text, true);
  perform set_config('request.jwt.claims', '{"observatorio_auth_method":"oauth"}', true);
  set local role authenticated;
  if exists(select from public.v_ocorrencias_publicas where id = v_relato)
     or exists(select from public.v_comentarios_publicos where ocorrencia_id = v_relato)
     or public.cliente_motivo_remocao(v_relato) is distinct from 'Motivo reservado ao autor' then
    raise exception 'remoção não preservou a projeção e o motivo privado do autor';
  end if;
  if exists(select from public.v_ocorrencias_publicas where id in (v_relato_moderador, v_relato_gestor, v_relato_dev))
     or public.cliente_motivo_remocao(v_relato_moderador) is distinct from 'Motivo do moderador'
     or public.cliente_motivo_remocao(v_relato_gestor) is distinct from 'Motivo do gestor'
     or public.cliente_motivo_remocao(v_relato_dev) is distinct from 'Motivo do Dev' then
    raise exception 'moderação, gestor e Dev precisam remover com o motivo privado correto';
  end if;
  reset role;
end $$;
rollback;
