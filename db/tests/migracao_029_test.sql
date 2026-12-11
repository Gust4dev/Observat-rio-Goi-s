do $$
begin
  if to_regclass('public.tokens_gestao') is null
     or not (select relrowsecurity from pg_class where oid = 'public.tokens_gestao'::regclass)
     or has_table_privilege('anon', 'public.tokens_gestao', 'select')
     or has_table_privilege('authenticated', 'public.tokens_gestao', 'select') then
    raise exception 'FALHOU: dados de token não foram preservados com acesso fechado';
  end if;
  if to_regprocedure('public.acompanhar_por_token(bytea)') is not null
     or to_regprocedure('public.solicitar_exclusao_por_token(bytea,boolean)') is not null
     or to_regprocedure('public.consultar_slot_imagem(bytea,smallint,text,text)') is not null
     or to_regprocedure('public.registrar_imagem(bytea,smallint,text,text,integer,text,text)') is not null
     or to_regprocedure('public.registrar_imagem(bytea,smallint,text,text,integer,text)') is not null
     or to_regprocedure('public.registrar_imagem(bytea,smallint,text,text,integer)') is not null
     or to_regprocedure('public.registrar_ocorrencia(smallint,smallint,text,text,boolean,text,text,boolean,text,bytea,public.moderacao_ocorrencia,integer,uuid,bytea)') is not null
     or to_regprocedure('public.consumir_limite(bytea,interval,integer)') is not null
     or to_regprocedure('public.triagem_sinais(text,text,bytea,interval,integer)') is not null then
    raise exception 'FALHOU: função antiga de token, limite ou triagem permaneceu ativa';
  end if;
  if not has_function_privilege('anon', 'public.acompanhar_ocorrencia(uuid)', 'execute')
     or has_function_privilege('anon', 'public.solicitar_exclusao_ocorrencia(uuid,boolean)', 'execute')
     or has_function_privilege('authenticated', 'public.solicitar_exclusao_ocorrencia(uuid,boolean)', 'execute') then
    raise exception 'FALHOU: acompanhamento público ou exclusão legada por UUID tem privilégio incorreto';
  end if;
end $$;
