create table interno.reservas_upload_imagem (
  ocorrencia_id uuid not null references public.ocorrencias(id) on delete cascade,
  ordem smallint not null check (ordem between 1 and 3),
  caminho text not null unique,
  hash_entrada text not null,
  expira_em timestamptz not null,
  primary key (ocorrencia_id, ordem)
);
revoke all on interno.reservas_upload_imagem from public, anon, authenticated;

drop function public.consultar_slot_imagem(uuid,smallint,text,text);
create or replace function public.consultar_slot_imagem(p_ocorrencia_id uuid,p_ordem smallint,p_hash_entrada text,p_contexto text,p_caminho text)
returns table(out_id uuid) language plpgsql security definer set search_path='' as $$
declare oc public.ocorrencias; im public.imagens; reserva interno.reservas_upload_imagem;
begin
 select o.* into oc from public.ocorrencias o where o.id=p_ocorrencia_id and o.autor_user_id=auth.uid()
   and o.moderacao='publicado' and public.elegibilidade_publicacao() is null
 for update of o;
 if not found then raise exception 'relato não encontrado' using errcode='P0002';end if;
 if p_ordem is null or p_ordem not between 1 and 3 or p_hash_entrada is null or p_hash_entrada !~ '^[a-f0-9]{64}$' or p_contexto is null or char_length(btrim(p_contexto)) not between 3 and 300 then raise exception 'imagem inválida' using errcode='22023';end if;
 select * into im from public.imagens where ocorrencia_id=oc.id and ordem=p_ordem;
 if not found then
  if p_caminho is null or p_caminho !~ '^[a-f0-9-]{36}/[1-3]/[a-f0-9]{64}\.jpg$'
     or split_part(p_caminho,'/',1) <> oc.id::text or split_part(p_caminho,'/',2) <> p_ordem::text then
    raise exception 'invalid image path' using errcode='22023';
  end if;
  select * into reserva from interno.reservas_upload_imagem where ocorrencia_id=oc.id and ordem=p_ordem for update;
  if found and (reserva.caminho is distinct from p_caminho or reserva.hash_entrada is distinct from p_hash_entrada)
      and (reserva.expira_em > clock_timestamp() or exists (
        select from storage.objects where bucket_id='imagens-quarentena' and name=reserva.caminho
      )) then
    raise exception 'slot occupied' using errcode='23505';
  end if;
  insert into interno.reservas_upload_imagem values (oc.id,p_ordem,p_caminho,p_hash_entrada,clock_timestamp()+interval '10 minutes')
  on conflict (ocorrencia_id,ordem) do update set caminho=excluded.caminho, hash_entrada=excluded.hash_entrada, expira_em=excluded.expira_em;
  return;
 end if;
 if im.hash_entrada is distinct from p_hash_entrada or im.moderacao='removido' then raise exception 'slot ocupado' using errcode='23505';end if;
 if im.moderacao='pendente' then update public.imagens set descricao_contexto=btrim(p_contexto) where id=im.id;end if;
 return query select im.id;
end $$;

create or replace function public.registrar_imagem(p_ocorrencia_id uuid,p_ordem smallint,p_caminho text,p_mime text,p_tamanho integer,p_contexto text,p_hash_entrada text)
returns uuid language plpgsql security definer set search_path='' as $$
declare oc public.ocorrencias; im public.imagens; resultado uuid;
begin
 select o.* into oc from public.ocorrencias o where o.id=p_ocorrencia_id and o.autor_user_id=auth.uid()
   and o.moderacao='publicado' and public.elegibilidade_publicacao() is null
 for update of o;
 if not found then raise exception 'relato não encontrado' using errcode='P0002';end if;
 if p_ordem is null or p_ordem not between 1 and 3 or p_hash_entrada is null or p_hash_entrada !~ '^[a-f0-9]{64}$' or p_contexto is null or char_length(btrim(p_contexto)) not between 3 and 300 or p_caminho is null or p_caminho !~ '^[a-f0-9-]{36}/[1-3]/[a-f0-9]{64}\.jpg$' or split_part(p_caminho,'/',1)<>p_ocorrencia_id::text or split_part(p_caminho,'/',2)<>p_ordem::text or p_mime is distinct from 'image/jpeg' or p_tamanho is null or p_tamanho not between 1 and 2097152 then raise exception 'imagem inválida' using errcode='22023';end if;
 select * into im from public.imagens where ocorrencia_id=oc.id and ordem=p_ordem;
 if found then
  if im.hash_entrada=p_hash_entrada and im.caminho_storage=p_caminho and im.tipo_mime=p_mime and im.tamanho_bytes=p_tamanho and im.moderacao<>'removido' then
   if im.moderacao='pendente' then update public.imagens set descricao_contexto=btrim(p_contexto) where id=im.id;end if;
   return im.id;
  end if;
  raise exception 'slot ocupado' using errcode='23505';
 end if;
 if not exists (select from interno.reservas_upload_imagem r where r.ocorrencia_id=oc.id
    and r.ordem=p_ordem and r.caminho=p_caminho and r.hash_entrada=p_hash_entrada) then
  raise exception 'missing upload reservation' using errcode='22023';
 end if;
 if not exists (select from storage.objects where bucket_id='imagens-quarentena' and name=p_caminho) then
  raise exception 'arquivo da imagem ausente' using errcode='22023';
 end if;
 insert into public.imagens(ocorrencia_id,ordem,caminho_storage,tipo_mime,tamanho_bytes,descricao_contexto,hash_entrada) values(oc.id,p_ordem,p_caminho,p_mime,p_tamanho,btrim(p_contexto),p_hash_entrada) returning id into resultado;
 delete from interno.reservas_upload_imagem where ocorrencia_id=oc.id and ordem=p_ordem;
 return resultado;
end $$;


revoke all on function public.consultar_slot_imagem(uuid,smallint,text,text,text),
  public.registrar_imagem(uuid,smallint,text,text,integer,text,text) from public, anon, authenticated;
grant execute on function public.consultar_slot_imagem(uuid,smallint,text,text,text),
  public.registrar_imagem(uuid,smallint,text,text,integer,text,text) to authenticated;

create function interno.cliente_pode_enviar_imagem(p_caminho text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if public.elegibilidade_publicacao() is not null then return false; end if;
  -- Lock the reservation through the Storage INSERT. An expired slot cannot be
  -- reassigned concurrently with an upload that was already authorized.
  perform 1 from interno.reservas_upload_imagem r
   where r.caminho=p_caminho and r.expira_em > clock_timestamp()
     and exists (select from public.ocorrencias o
       where o.id=r.ocorrencia_id and o.autor_user_id=auth.uid() and o.moderacao='publicado')
   for share of r;
  return found;
end;
$$;
revoke all on function interno.cliente_pode_enviar_imagem(text) from public, anon;
grant execute on function interno.cliente_pode_enviar_imagem(text) to authenticated;

grant insert on storage.objects to authenticated;
create policy observatorio_upload_proprio_restrito on storage.objects as restrictive for insert to authenticated
  with check (bucket_id = 'imagens-quarentena' and interno.cliente_pode_enviar_imagem(name));
create policy observatorio_upload_proprio on storage.objects for insert to authenticated
  with check (bucket_id = 'imagens-quarentena' and interno.cliente_pode_enviar_imagem(name));

do $$
begin
  if to_regclass('storage.buckets') is not null then
    update storage.buckets
       set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg']
     where id='imagens-quarentena';
  end if;
end
$$;
