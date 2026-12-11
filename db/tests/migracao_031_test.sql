begin;
-- 028 fecha operações administrativas durante a transição; 032 instala papéis.
-- Aqui, o teste isola o contrato de remoção sem testar MFA (coberto por 033).
create or replace function interno.admin_sessao_autorizada()
returns boolean language sql stable security definer set search_path = '' as $$ select true $$;

do $$
declare
  v_autor uuid := '39000000-0000-0000-0000-000000000032';
  v_admin uuid := '39000000-0000-0000-0000-000000000033';
  v_excluido uuid := '39000000-0000-0000-0000-000000000034';
  v_municipio smallint;
  v_categoria smallint;
  v_publicado uuid;
  v_removido uuid;
  v_preservado uuid;
  v_protocolo text;
  v_motivo text;
begin
  -- Uma alteração que adicione e-mail, telefone ou ID de conta a qualquer
  -- projeção pública deve falhar antes de expor a nova coluna pela API.
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = any(array[
         'v_ocorrencias_publicas', 'v_imagens_publicas', 'v_atualizacoes_publicas',
         'v_respostas_publicas', 'v_comentarios_publicos', 'v_indicadores_gerais',
         'v_indicadores_municipio_categoria', 'v_indicadores_mensal',
         'v_indicadores_situacao', 'v_dados_painel'
       ])
       and lower(column_name) ~ '(user_id|auth_user_id|email|telefone|phone|whatsapp)'
  ) then
    raise exception 'projeções públicas não podem expor vínculo de conta nem contato';
  end if;

  insert into public.municipios(ibge_codigo, nome, slug)
    values (5200001, 'Município de teste', 'municipio-de-teste')
    on conflict (ibge_codigo) do update set nome = excluded.nome
    returning id into v_municipio;
  insert into public.categorias(slug, nome)
    values ('teste-seguranca', 'Teste de segurança')
    on conflict (slug) do update set nome = excluded.nome
    returning id into v_categoria;

  insert into auth.users(id, email, email_confirmed_at) values
    (v_autor, 'autor@example.test', now()),
    (v_admin, 'moderador@example.test', now()),
    (v_excluido, 'excluido@example.test', now());
  insert into public.administradores(user_id, papel, ativo) values (v_admin, 'moderador', true);

  perform set_config('request.jwt.claim.sub', v_autor::text, false);
  perform set_config('request.jwt.claims', '{"observatorio_auth_method":"oauth"}', false);
  select out_id, out_protocolo into v_publicado, v_protocolo
    from public.registrar_ocorrencia(
      v_municipio, v_categoria, 'Relato teste público',
      'Descrição de teste com conteúdo suficiente para ser publicado.', true,
      null, null, false, null, 'pendente', null,
      '49000000-0000-0000-0000-000000000031', null
    );
  if not exists(select 1 from public.ocorrencias where id = v_publicado and autor_user_id = v_autor and moderacao = 'publicado') then
    raise exception 'criação precisa publicar e vincular o autor atomicamente';
  end if;
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='v_ocorrencias_publicas' and column_name='autor_user_id') then
    raise exception 'view pública não pode expor vínculo de conta';
  end if;
  if (select count(*) from public.registrar_ocorrencia(
      v_municipio, v_categoria, 'Relato teste público',
      'Descrição de teste com conteúdo suficiente para ser publicado.', true,
      null, null, false, null, 'pendente', null,
      '49000000-0000-0000-0000-000000000031', null
    )) <> 1 then
    raise exception 'repetição idempotente do mesmo autor deve retornar resultado';
  end if;
  begin
    perform * from public.registrar_ocorrencia(
      v_municipio, v_categoria, 'Outro relato',
      'Conteúdo diferente reaproveitando uma chave idempotente.', true,
      null, null, false, null, 'publicado', null,
      '49000000-0000-0000-0000-000000000031', null
    );
    raise exception 'chave idempotente não pode aceitar outro conteúdo';
  exception when unique_violation then null;
  end;

  insert into public.comentarios_relato(ocorrencia_id, admin_id, texto)
    values (v_publicado, v_admin, 'Comentário público da equipe');
  if not exists(select 1 from public.v_comentarios_publicos where ocorrencia_id = v_publicado) then
    raise exception 'comentário deve aparecer enquanto o relato está público';
  end if;

  select out_id into v_removido from public.registrar_ocorrencia(
      v_municipio, v_categoria, 'Relato para remoção',
      'Descrição de teste para cobrir a remoção privada do relato.', false,
      null, null, false, null, 'publicado', null,
      '49000000-0000-0000-0000-000000000032', null
  );
  insert into public.comentarios_relato(ocorrencia_id, admin_id, texto)
    values (v_removido, v_admin, 'Comentário que deve ficar oculto');
  perform set_config('request.jwt.claim.sub', v_admin::text, false);
  perform set_config('request.jwt.claims', '{"aal":"aal2"}', false);
  perform public.admin_remover_relato_falso(v_removido, 'O conteúdo foi confirmado como falso.');
  if not exists(select 1 from public.ocorrencias where id = v_removido and moderacao = 'removido' and motivo_remocao is null) then
    raise exception 'remoção falsa precisa ocultar relato e motivo público';
  end if;
  if exists(select 1 from public.v_comentarios_publicos where ocorrencia_id = v_removido) then
    raise exception 'comentários devem desaparecer com a remoção';
  end if;
  if not exists(select 1 from public.outbox_notificacoes where ocorrencia_id = v_removido and destinatario = 'autor@example.test' and payload->>'motivo' = 'O conteúdo foi confirmado como falso.') then
    raise exception 'remoção e notificação privada precisam ser atômicas';
  end if;
  if exists(select 1 from public.historico_moderacao where ocorrencia_id = v_removido
      and acao = 'relato_falso_removido'
      and ((antes ? 'autor_user_id') or (depois ? 'autor_user_id'))) then
    raise exception 'snapshots de auditoria não podem reter o vínculo privado do autor';
  end if;
  perform set_config('request.jwt.claim.sub', v_autor::text, false);
  select public.cliente_motivo_remocao(v_removido) into v_motivo;
  if v_motivo is distinct from 'O conteúdo foi confirmado como falso.' then
    raise exception 'autor deve conseguir consultar motivo privado';
  end if;
  delete from auth.users where id = v_autor;
  if not exists(select 1 from public.ocorrencias where id = v_removido and autor_user_id is null and titulo = 'Relato para remoção')
     or exists(select 1 from public.outbox_notificacoes where ocorrencia_id = v_removido and destinatario is not null) then
    raise exception 'excluir conta deve preservar o relato e remover o e-mail pendente do outbox';
  end if;
  if exists(select 1 from public.acompanhar_ocorrencia(v_removido)) then
    raise exception 'acompanhamento público não pode retornar conteúdo removido';
  end if;

  perform set_config('request.jwt.claim.sub', v_excluido::text, false);
  perform set_config('request.jwt.claims', '{"observatorio_auth_method":"oauth"}', false);
  select out_id into v_preservado from public.registrar_ocorrencia(
      v_municipio, v_categoria, 'Relato de conta excluída',
      'O conteúdo permanece depois da exclusão da conta do titular.', true,
      null, null, false, null, 'publicado', null,
      '49000000-0000-0000-0000-000000000033', null
  );
  insert into public.historico_moderacao(ocorrencia_id, admin_id, acao, motivo)
    values (v_preservado, v_excluido, 'auditoria_teste', 'registro preservado');
  delete from auth.users where id = v_excluido;
  if not exists(select 1 from public.ocorrencias where id = v_preservado and autor_user_id is null and titulo = 'Relato de conta excluída') then
    raise exception 'exclusão de Auth deve desvincular, sem apagar o relato';
  end if;
  if not exists(select 1 from public.historico_moderacao where ocorrencia_id = v_preservado and admin_id is null and acao = 'auditoria_teste') then
    raise exception 'auditoria deve sobreviver à exclusão do usuário';
  end if;
end
$$;
rollback;
