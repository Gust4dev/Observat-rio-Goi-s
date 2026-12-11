do $$
declare
  v_user uuid := '39000000-0000-0000-0000-000000000030';
  v_google uuid := '39000000-0000-0000-0000-000000000031';
  v_result text;
begin
  if not (select relrowsecurity from pg_class where oid = 'public.perfis_clientes'::regclass) then
    raise exception 'perfis_clientes precisa de RLS';
  end if;
  if has_table_privilege('anon', 'public.perfis_clientes', 'select') then
    raise exception 'anon não pode consultar perfis';
  end if;
  if has_table_privilege('authenticated', 'public.perfis_clientes', 'update') then
    raise exception 'cliente não pode alterar perfil diretamente';
  end if;
  if has_function_privilege('anon', 'public.elegibilidade_publicacao()', 'execute') then
    raise exception 'anon não pode consultar elegibilidade de cliente';
  end if;

  insert into auth.users(id, email) values (v_user, 'senha@example.test');
  if not exists(select 1 from public.perfis_clientes where user_id = v_user) then
    raise exception 'perfil não foi criado para a conta Auth';
  end if;

  perform set_config('request.jwt.claim.sub', v_user::text, false);
  perform set_config('request.jwt.claims', '{"observatorio_auth_method":"password"}', false);
  if public.elegibilidade_publicacao() is distinct from 'email_nao_confirmado' then
    raise exception 'senha sem confirmação deve ser bloqueada';
  end if;

  update auth.users set email_confirmed_at = now() where id = v_user;
  perform public.observatorio_custom_access_token_hook(jsonb_build_object(
    'user_id', v_user, 'authentication_method', 'email/signup',
    'claims', jsonb_build_object('email', 'senha@example.test')
  ));
  if public.elegibilidade_publicacao() is distinct from 'telefone_obrigatorio' then
    raise exception 'senha confirmada sem telefone deve pedir telefone';
  end if;

  v_result := public.cliente_atualizar_telefone('(62) 99999-0000');
  if v_result <> '+5562999990000' then raise exception 'telefone não foi normalizado'; end if;
  if public.elegibilidade_publicacao() is not null then
    raise exception 'senha confirmada com telefone deve publicar';
  end if;

  insert into auth.users(id, email) values (v_google, 'google@example.test');
  update auth.users set email_confirmed_at = now() where id = v_google;
  perform public.observatorio_custom_access_token_hook(jsonb_build_object(
    'user_id', v_google, 'authentication_method', 'oauth',
    'claims', jsonb_build_object('email', 'google@example.test')
  ));
  if (select email_confirmado_para from public.perfis_clientes where user_id = v_google) is not null then
    raise exception 'a confirmação do Google não deve ser herdada pela sessão de senha';
  end if;
  perform public.observatorio_custom_access_token_hook(jsonb_build_object(
    'user_id', v_google, 'authentication_method', 'magiclink',
    'claims', jsonb_build_object('email', 'google@example.test')
  ));
  if (select email_confirmado_para from public.perfis_clientes where user_id = v_google) is distinct from 'google@example.test' then
    raise exception 'confirmação por link não marcou o endereço usado pela sessão de senha';
  end if;
  perform set_config('request.jwt.claim.sub', v_google::text, false);
  perform set_config('request.jwt.claims', '{"observatorio_auth_method":"password"}', false);
  if public.elegibilidade_publicacao() is distinct from 'telefone_obrigatorio' then
    raise exception 'senha com e-mail comprovado deve avançar para a exigência de telefone';
  end if;

  perform set_config('request.jwt.claim.sub', v_google::text, false);
  begin
    perform public.cliente_atualizar_telefone('62999990000');
    raise exception 'telefone duplicado deveria falhar';
  exception when unique_violation then null;
  end;

  update auth.users set email = 'novo@example.test' where id = v_user;
  if (select email_confirmado_para from public.perfis_clientes where user_id = v_user) is not null then
    raise exception 'troca de e-mail precisa invalidar confirmação anterior';
  end if;

  perform set_config('request.jwt.claim.sub', v_google::text, false);
  perform set_config('request.jwt.claims', '{"observatorio_auth_method":"oauth"}', false);
  if public.elegibilidade_publicacao() is not null then
    raise exception 'sessão Google deve publicar sem telefone';
  end if;

  perform set_config('request.jwt.claims', '{}', false);
  if public.elegibilidade_publicacao() is distinct from 'email_nao_confirmado' then
    raise exception 'método ausente deve falhar fechado';
  end if;

  v_result := public.observatorio_custom_access_token_hook(jsonb_build_object(
    'authentication_method', 'token_refresh',
    'claims', jsonb_build_object('amr', jsonb_build_array(
      jsonb_build_object('method', 'password', 'timestamp', 100),
      jsonb_build_object('method', 'token_refresh', 'timestamp', 200)
    ))
  )) -> 'claims' ->> 'observatorio_auth_method';
  if v_result is distinct from 'password' then raise exception 'refresh precisa preservar método de sessão'; end if;
end
$$;
