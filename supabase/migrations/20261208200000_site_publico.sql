-- Abre o esquema operacional no ambiente de dados fictícios.
begin;

-- Bloqueio de transição: operações administrativas antigas devem permanecer
-- negadas até as novas RPCs e capacidades serem instaladas pela migration 032.
create or replace function interno.exige_admin(p_minimo public.papel_admin)
returns void language plpgsql stable security definer set search_path='' as $$
begin
  raise exception 'administração em transição de segurança' using errcode = '42501';
end $$;

-- Dados gerados também entram no site público nesta versão sem modo demo.
create or replace function interno.gerado_visivel(p_gerado boolean)
returns boolean language sql stable set search_path='' as $$
  select true
$$;

-- A remoção de contas não deve bloquear registros históricos ou de operações.
alter table public.imagens drop constraint imagens_operacao_admin_por_fkey;
alter table public.imagens add constraint imagens_operacao_admin_por_fkey
  foreign key (operacao_admin_por) references auth.users(id) on delete set null;

create or replace function public.admin_preparar_imagem(p_imagem_id uuid,p_acao text)
returns table(out_operacao uuid,out_caminho text,out_moderacao public.moderacao_ocorrencia)
language plpgsql security definer set search_path='' as $$
declare im public.imagens; operacao uuid:=gen_random_uuid();
begin
 perform interno.exige_admin('moderador');
 if p_acao not in ('aprovar','remover') or p_acao is null then raise exception 'ação inválida' using errcode='22023';end if;
 select * into im from public.imagens where id=p_imagem_id for update;
 if not found then raise exception 'imagem inexistente' using errcode='P0002';end if;
 if im.operacao_admin_ate>clock_timestamp() then raise exception 'operação em andamento' using errcode='55P03';end if;
 if p_acao='aprovar' and im.moderacao not in ('pendente','publicado') then raise exception 'imagem indisponível' using errcode='22023';end if;
 update public.imagens set operacao_admin_id=operacao,operacao_admin_ate=clock_timestamp()+interval '2 minutes',operacao_admin_por=null,operacao_admin_acao=p_acao where id=p_imagem_id;
 return query select operacao,im.caminho_storage,im.moderacao;
end $$;

create or replace function public.admin_abandonar_imagem(p_imagem_id uuid,p_operacao uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform interno.exige_admin('moderador');
 update public.imagens set operacao_admin_id=null,operacao_admin_ate=null,operacao_admin_por=null,operacao_admin_acao=null where id=p_imagem_id and operacao_admin_id=p_operacao;
 return found;
end $$;

create or replace function public.admin_moderar_imagem(p_imagem_id uuid,p_acao text,p_motivo text,p_descricao_publica text,p_checklist jsonb,p_operacao uuid)
returns void language plpgsql security definer set search_path='' as $$
declare im public.imagens; novo public.moderacao_ocorrencia; descricao text:=nullif(btrim(p_descricao_publica),''); esperado text[]:=array['agressao','documento','menor','numero_residencia','placa','rosto']; chaves text[];
begin
 perform interno.exige_admin('moderador');
 select * into im from public.imagens where id=p_imagem_id for update;
 if not found then raise exception 'imagem inexistente' using errcode='P0002';end if;
 if im.operacao_admin_id is distinct from p_operacao or p_operacao is null or im.operacao_admin_acao is distinct from p_acao or im.operacao_admin_ate<=clock_timestamp() then raise exception 'operação vencida' using errcode='55P03';end if;
 if p_checklist is null or jsonb_typeof(p_checklist)<>'object' then raise exception 'checklist obrigatório' using errcode='22023';end if;
 select array_agg(k order by k) into chaves from jsonb_object_keys(p_checklist) k;
 if chaves is distinct from esperado or exists(select 1 from jsonb_each(p_checklist) e where jsonb_typeof(e.value)<>'boolean') then raise exception 'checklist inválido' using errcode='22023';end if;
 if p_acao='aprovar' then
  if descricao is null or char_length(descricao)>300 or exists(select 1 from jsonb_each(p_checklist) e where e.value<>'false'::jsonb) or im.moderacao not in ('pendente','publicado') then raise exception 'aprovação inválida' using errcode='22023';end if;
  if im.moderacao='publicado' and im.descricao_publica is distinct from descricao then raise exception 'aprovação conflitante' using errcode='22023';end if;
  novo:='publicado';
 elsif p_acao='remover' then
  if char_length(btrim(coalesce(p_motivo,'')))=0 then raise exception 'motivo obrigatório' using errcode='22023';end if;
  novo:='removido';descricao:=null;
 else raise exception 'ação inválida' using errcode='22023';end if;
 update public.imagens set moderacao=novo,descricao_publica=descricao,operacao_admin_id=null,operacao_admin_ate=null,operacao_admin_por=null,operacao_admin_acao=null where id=p_imagem_id;
 if im.moderacao<>novo then
  perform interno.registra_historico(im.ocorrencia_id,'imagem_'||p_acao,p_motivo,jsonb_build_object('imagem',p_imagem_id,'moderacao',im.moderacao),jsonb_build_object('imagem',p_imagem_id,'moderacao',novo,'descricao_publica',descricao,'checklist',p_checklist));
 end if;
end $$;

create function public.acompanhar_ocorrencia(p_id uuid)
returns table (
  out_id uuid, out_protocolo text, out_titulo text, out_situacao public.situacao_ocorrencia,
  out_moderacao public.moderacao_ocorrencia, out_motivo_remocao text,
  out_publicado_em timestamptz, out_criado_em timestamptz,
  out_atualizacoes jsonb, out_respostas jsonb
)
language sql stable security definer set search_path = '' as $$
  select o.id, o.protocolo, o.titulo, o.situacao, o.moderacao, o.motivo_remocao,
         o.publicado_em, o.criado_em,
         coalesce((
           select jsonb_agg(jsonb_build_object(
             'id', a.id, 'tipo', a.tipo, 'situacao_nova', a.situacao_nova,
             'texto', a.texto, 'evidencia', a.evidencia, 'criado_em', a.criado_em
           ) order by a.criado_em, a.id)
             from public.atualizacoes a
            where a.ocorrencia_id = o.id and a.publica
         ), '[]'::jsonb),
         coalesce((
           select jsonb_agg(jsonb_build_object(
             'id', r.id, 'autor_vinculo', r.autor_vinculo, 'texto', r.texto, 'criado_em', r.criado_em
           ) order by r.criado_em, r.id)
             from public.respostas r
            where r.ocorrencia_id = o.id and r.status = 'publicada'
         ), '[]'::jsonb)
    from public.ocorrencias o
   where o.id = p_id
$$;

create or replace function public.solicitar_exclusao_ocorrencia(p_id uuid, p_apagar_conteudo boolean default false)
returns text[]
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_paths text[] := '{}';
begin
  select o.id into v_id from public.ocorrencias o where o.id = p_id for update;
  if v_id is null then
    raise exception 'relato não encontrado' using errcode = 'P0002';
  end if;

  delete from public.contatos_privados where ocorrencia_id = v_id;

  if p_apagar_conteudo and not exists (
    select from public.historico_moderacao where ocorrencia_id = v_id and acao = 'exclusao_titular'
  ) then
    delete from public.tokens_gestao where ocorrencia_id = v_id;
    delete from public.confirmacoes where ocorrencia_id = v_id;
    with retiradas as (
      delete from public.imagens where ocorrencia_id = v_id returning id, caminho_storage
    )
    select coalesce(array_agg(caminho) filter (where caminho is not null), '{}')
      into v_paths
      from retiradas cross join lateral (values (caminho_storage), (id::text || '.jpg')) as objetos(caminho);
    update public.ocorrencias
       set titulo = '[conteúdo removido a pedido do titular]',
           descricao = '[conteúdo removido a pedido do titular]',
           moderacao = 'removido', removido_em = now(),
           motivo_remocao = 'Exclusão solicitada pelo titular'
     where id = v_id;
    insert into public.historico_moderacao (ocorrencia_id, admin_id, acao, motivo)
      values (v_id, null, 'exclusao_titular', 'Contato e conteúdo apagados a pedido do titular');
  elsif not p_apagar_conteudo then
    insert into public.historico_moderacao (ocorrencia_id, admin_id, acao, motivo)
      values (v_id, null, 'exclusao_contato_titular', 'Contato apagado a pedido do titular');
  end if;
  return v_paths;
end $$;

create function public.registrar_ocorrencia(
  p_municipio_id smallint, p_categoria_id smallint, p_titulo text, p_descricao text,
  p_anonimo boolean, p_nome text, p_whatsapp text,
  p_consentimento boolean, p_consentimento_versao text,
  p_moderacao public.moderacao_ocorrencia default 'pendente',
  p_retencao_dias integer default null,
  p_chave_idempotencia uuid default null,
  p_origem_hash bytea default null
) returns table (out_id uuid, out_protocolo text, out_repetida boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_protocolo text;
  v_tentativas integer := 0;
  v_ex record;
begin
  if p_moderacao not in ('pendente','publicado','retido') then
    raise exception 'moderação inicial inválida' using errcode = '22023';
  end if;
  if p_anonimo and (p_nome is not null or p_whatsapp is not null) then
    raise exception 'ocorrência anônima não pode ter contato' using errcode = '22023';
  end if;

  -- repetição da mesma requisição (rede ruim no celular): devolve a existente
  if p_chave_idempotencia is not null then
    select o.id as id, o.protocolo as protocolo into v_ex
      from public.ocorrencias o
     where o.chave_idempotencia = p_chave_idempotencia;
    if found then
      out_id := v_ex.id; out_protocolo := v_ex.protocolo; out_repetida := true;
      return next; return;
    end if;
  end if;

  loop
    v_protocolo := 'OG-' || to_char(now() at time zone 'America/Sao_Paulo', 'YY') || '-'
                   || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.ocorrencias o where o.protocolo = v_protocolo);
    v_tentativas := v_tentativas + 1;
    if v_tentativas > 5 then raise exception 'não foi possível gerar protocolo'; end if;
  end loop;

  begin
    insert into public.ocorrencias
      (protocolo, municipio_id, categoria_id, titulo, descricao, anonimo, moderacao, publicado_em,
       chave_idempotencia, texto_hash, origem_hash)
    values
      (v_protocolo, p_municipio_id, p_categoria_id, btrim(p_titulo), btrim(p_descricao), p_anonimo,
       p_moderacao, case when p_moderacao = 'publicado' then now() end,
       p_chave_idempotencia, interno.hash_texto(p_titulo, p_descricao), p_origem_hash)
    returning id into v_id;
  exception when unique_violation then
    -- corrida: outra requisição com a mesma chave acabou de gravar
    if p_chave_idempotencia is null then raise; end if;
    select o.id as id, o.protocolo as protocolo into v_ex
      from public.ocorrencias o
     where o.chave_idempotencia = p_chave_idempotencia;
    if not found then raise; end if;
    out_id := v_ex.id; out_protocolo := v_ex.protocolo; out_repetida := true;
    return next; return;
  end;

  if p_nome is not null or p_whatsapp is not null then
    insert into public.contatos_privados
      (ocorrencia_id, nome, whatsapp, consentimento_atualizacoes, consentimento_em, consentimento_versao, expira_em)
    values
      (v_id, nullif(btrim(p_nome), ''), p_whatsapp, coalesce(p_consentimento, false),
       case when coalesce(p_consentimento, false) then now() end,
       case when coalesce(p_consentimento, false) then p_consentimento_versao end,
       case when p_retencao_dias is not null then now() + make_interval(days => p_retencao_dias) end);
  end if;

  out_id := v_id; out_protocolo := v_protocolo; out_repetida := false;
  return next;
end $$;

create or replace function public.consultar_slot_imagem(p_ocorrencia_id uuid,p_ordem smallint,p_hash_entrada text,p_contexto text)
returns table(out_id uuid) language plpgsql security definer set search_path='' as $$
declare oc public.ocorrencias; im public.imagens;
begin
 select o.* into oc from public.ocorrencias o where o.id=p_ocorrencia_id for update of o;
 if not found then raise exception 'relato não encontrado' using errcode='P0002';end if;
 if oc.moderacao='removido' then raise exception 'removido' using errcode='22023';end if;
 if p_ordem is null or p_ordem not between 1 and 3 or p_hash_entrada is null or p_hash_entrada !~ '^[a-f0-9]{64}$' or p_contexto is null or char_length(btrim(p_contexto)) not between 3 and 300 then raise exception 'imagem inválida' using errcode='22023';end if;
 select * into im from public.imagens where ocorrencia_id=oc.id and ordem=p_ordem;
 if not found then return;end if;
 if im.hash_entrada is distinct from p_hash_entrada or im.moderacao='removido' then raise exception 'slot ocupado' using errcode='23505';end if;
 if im.moderacao='pendente' then update public.imagens set descricao_contexto=btrim(p_contexto) where id=im.id;end if;
 return query select im.id;
end $$;

create or replace function public.registrar_imagem(p_ocorrencia_id uuid,p_ordem smallint,p_caminho text,p_mime text,p_tamanho integer,p_contexto text,p_hash_entrada text)
returns uuid language plpgsql security definer set search_path='' as $$
declare oc public.ocorrencias; im public.imagens; resultado uuid;
begin
 select o.* into oc from public.ocorrencias o where o.id=p_ocorrencia_id for update of o;
 if not found then raise exception 'relato não encontrado' using errcode='P0002';end if;
 if oc.moderacao='removido' then raise exception 'removido' using errcode='22023';end if;
 if p_ordem is null or p_ordem not between 1 and 3 or p_hash_entrada is null or p_hash_entrada !~ '^[a-f0-9]{64}$' or p_contexto is null or char_length(btrim(p_contexto)) not between 3 and 300 or p_caminho is null or p_caminho !~ '^([a-f0-9-]{36}|[a-f0-9]{64})/[1-3]/[a-f0-9]{64}\.jpg$' or split_part(p_caminho,'/',1) not in (p_ocorrencia_id::text, encode(sha256(convert_to(p_ocorrencia_id::text,'UTF8')),'hex')) or split_part(p_caminho,'/',2)<>p_ordem::text or p_mime is distinct from 'image/jpeg' or p_tamanho is null or p_tamanho not between 1 and 2097152 then raise exception 'imagem inválida' using errcode='22023';end if;
 select * into im from public.imagens where ocorrencia_id=oc.id and ordem=p_ordem;
 if found then
  if im.hash_entrada=p_hash_entrada and im.caminho_storage=p_caminho and im.tipo_mime=p_mime and im.tamanho_bytes=p_tamanho and im.moderacao<>'removido' then
   if im.moderacao='pendente' then update public.imagens set descricao_contexto=btrim(p_contexto) where id=im.id;end if;
   return im.id;
  end if;
  raise exception 'slot ocupado' using errcode='23505';
 end if;
 insert into public.imagens(ocorrencia_id,ordem,caminho_storage,tipo_mime,tamanho_bytes,descricao_contexto,hash_entrada) values(oc.id,p_ordem,p_caminho,p_mime,p_tamanho,btrim(p_contexto),p_hash_entrada) returning id into resultado;
 return resultado;
end $$;

-- As interações públicas são habilitadas para qualquer relato publicado.
create or replace function public.registrar_confirmacao(p_ocorrencia_id uuid,p_chave_hash bytea)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_n integer;
begin
  perform 1 from public.ocorrencias where id=p_ocorrencia_id and moderacao='publicado' for share;
  if not found then return false; end if;
  insert into public.confirmacoes(ocorrencia_id,chave_dedup_hash) values(p_ocorrencia_id,p_chave_hash) on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n=1;
end $$;

create or replace function public.registrar_denuncia(p_ocorrencia_id uuid,p_motivo text,p_texto text,p_origem_hash bytea)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_inserida integer;
begin
  if p_origem_hash is null or octet_length(p_origem_hash)<>32 then raise exception 'origem inválida' using errcode='22023'; end if;
  if not exists(select 1 from public.ocorrencias where id=p_ocorrencia_id and moderacao='publicado') then return false; end if;
  insert into public.denuncias(ocorrencia_id,motivo,texto,origem_hash) values(p_ocorrencia_id,p_motivo,p_texto,p_origem_hash) on conflict do nothing;
  get diagnostics v_inserida = row_count;
  return v_inserida=1;
end $$;

create or replace function public.registrar_resposta(p_ocorrencia_id uuid,p_vinculo text,p_contato text,p_texto text,p_origem_hash bytea)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_inserida integer;
begin
  if p_origem_hash is null or octet_length(p_origem_hash)<>32 then raise exception 'origem inválida' using errcode='22023'; end if;
  if not exists(select 1 from public.ocorrencias where id=p_ocorrencia_id and moderacao='publicado') then return false; end if;
  insert into public.respostas(ocorrencia_id,autor_vinculo,contato,texto,origem_hash) values(p_ocorrencia_id,btrim(p_vinculo),btrim(p_contato),btrim(p_texto),p_origem_hash) on conflict do nothing;
  get diagnostics v_inserida = row_count;
  return v_inserida=1;
end $$;

-- O gatilho anterior protegia dados fictícios contra escrita. Não há mais modo somente leitura.
create or replace function interno.proteger_relato_gerado() returns trigger
language plpgsql set search_path='' as $$ begin return new; end $$;

do $$
declare rotina regprocedure;
begin
  for rotina in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and left(p.proname, 6) = 'admin_'
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', rotina);
  end loop;
end $$;

-- Não abrir ACLs nesta etapa. As projeções públicas existentes continuam sujeitas
-- às permissões já instaladas; a política final de identidade é aplicada por 030–034.

commit;
