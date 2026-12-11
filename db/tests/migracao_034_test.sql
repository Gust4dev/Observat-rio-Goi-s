begin;
do $$
declare
  v_titular uuid := '54000000-0000-4000-8000-000000000001';
  v_outro uuid := '54000000-0000-4000-8000-000000000002';
  v_relato uuid;
  v_municipio smallint;
  v_categoria smallint;
  v_imagem uuid;
  v_caminho text;
  v_caminho_alheio text;
  v_hash text := repeat('a', 64);
begin
  insert into public.municipios(ibge_codigo,nome,slug) values (5200050,'Teste 034','teste-034')
    on conflict (ibge_codigo) do update set nome=excluded.nome returning id into v_municipio;
  insert into public.categorias(slug,nome) values ('teste-034','Teste 034') returning id into v_categoria;
  insert into auth.users(id,email,email_confirmed_at) values
    (v_titular,'titular-034@example.test',now()), (v_outro,'outro-034@example.test',now());
  perform set_config('request.jwt.claim.sub',v_titular::text,true);
  perform set_config('request.jwt.claims','{"observatorio_auth_method":"oauth"}',true);
  select out_id into v_relato from public.registrar_ocorrencia(
    v_municipio,v_categoria,'Relato para teste de imagem','Descricao suficiente para publicar relato de teste.',
    true,null,null,false,null,'publicado',null,'54000000-0000-4000-8000-000000000003',null
  );
  v_caminho := v_relato::text || '/1/' || v_hash || '.jpg';
  v_caminho_alheio := v_relato::text || '/1/' || repeat('b',64) || '.jpg';
  if has_function_privilege('anon','public.consultar_slot_imagem(uuid,smallint,text,text,text)','EXECUTE')
     or has_function_privilege('anon','public.registrar_imagem(uuid,smallint,text,text,integer,text,text)','EXECUTE') then
    raise exception 'anon has access to upload RPCs';
  end if;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',v_outro::text,true);
  begin
    perform public.consultar_slot_imagem(v_relato,1::smallint,v_hash,'Imagem privada',v_caminho);
    raise exception 'another customer checked the slot';
  exception when no_data_found then null;
  end;
  begin
    insert into storage.objects(bucket_id,name) values('imagens-quarentena',v_caminho);
    raise exception 'another customer uploaded a file';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',v_titular::text,true);
  perform set_config('request.jwt.claims','{"observatorio_auth_method":"password"}',true);
  begin
    insert into storage.objects(bucket_id,name) values('imagens-quarentena',v_caminho);
    raise exception 'password session without phone uploaded a file';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claims','{"observatorio_auth_method":"oauth"}',true);
  begin
    perform public.registrar_imagem(v_relato,1::smallint,v_caminho,'image/jpeg',200,'Imagem privada',v_hash);
    raise exception 'registered an image without an object';
  exception when invalid_parameter_value then null;
  end;
  perform public.consultar_slot_imagem(v_relato,1::smallint,v_hash,'Imagem privada',v_caminho_alheio);
  reset role;
  update interno.reservas_upload_imagem set expira_em=clock_timestamp()-interval '1 second' where ocorrencia_id=v_relato;
  set local role authenticated;
  perform public.consultar_slot_imagem(v_relato,1::smallint,v_hash,'Imagem privada',v_caminho);
  perform public.consultar_slot_imagem(v_relato,1::smallint,v_hash,'Imagem privada',v_caminho);
  begin
    perform public.consultar_slot_imagem(v_relato,1::smallint,v_hash,'Imagem privada',v_caminho_alheio);
    raise exception 'another digest took the active reservation';
  exception when unique_violation then null;
  end;
  begin
    insert into storage.objects(bucket_id,name) values('imagens-quarentena',v_caminho_alheio);
    raise exception 'another digest used the active reservation';
  exception when insufficient_privilege then null;
  end;
  insert into storage.objects(bucket_id,name) values('imagens-quarentena',v_caminho);
  v_imagem := public.registrar_imagem(v_relato,1::smallint,v_caminho,'image/jpeg',200,'Imagem privada',v_hash);
  if v_imagem is distinct from (select out_id from public.consultar_slot_imagem(v_relato,1::smallint,v_hash,'Imagem privada',v_caminho)) then
    raise exception 'image retry did not return the same id';
  end if;
  if exists (select from storage.objects where name=v_caminho) then
    raise exception 'customer can download private images';
  end if;
  reset role;
end;
$$;
rollback;
