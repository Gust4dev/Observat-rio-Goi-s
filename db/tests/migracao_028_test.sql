do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.ocorrencias'::regclass) then
    raise exception '028 não pode desligar RLS das ocorrências';
  end if;
  if has_table_privilege('anon', 'public.ocorrencias', 'insert')
     or has_table_privilege('anon', 'public.ocorrencias', 'update')
     or has_table_privilege('anon', 'public.ocorrencias', 'delete')
     or has_table_privilege('authenticated', 'public.ocorrencias', 'update') then
    raise exception '028 não pode conceder DML amplo em ocorrências';
  end if;
  if exists (
    select 1 from pg_policies
     where schemaname = 'storage' and tablename = 'objects'
       and policyname = 'observatorio_objetos_publicos'
  ) then
    raise exception '028 não pode abrir Storage em todos os buckets';
  end if;
  if not has_table_privilege('anon', 'public.v_ocorrencias_publicas', 'select') then
    raise exception 'a projeção pública de relatos deve continuar disponível';
  end if;
  if has_function_privilege('anon', 'public.admin_resumo_fila()', 'execute')
     or has_function_privilege('authenticated', 'public.admin_resumo_fila()', 'execute') then
    raise exception 'RPC administrativa legada precisa ficar fechada durante a transição';
  end if;
end
$$;
