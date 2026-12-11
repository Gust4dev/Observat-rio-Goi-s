-- Autoria privada, comentários públicos de admins e remoção atômica por falsidade.

alter table public.ocorrencias
  add column autor_user_id uuid references auth.users(id) on delete set null;
create index ocorrencias_autor_user_idx on public.ocorrencias(autor_user_id) where autor_user_id is not null;
alter table public.ocorrencias drop constraint if exists remocao_exige_motivo;

create table public.comentarios_relato (
  id bigint generated always as identity primary key,
  ocorrencia_id uuid not null references public.ocorrencias(id) on delete cascade,
  admin_id uuid references auth.users(id) on delete set null,
  texto text not null check (char_length(btrim(texto)) between 1 and 4000),
  oculto boolean not null default false,
  criado_em timestamptz not null default now()
);
create index comentarios_relato_publicos_idx on public.comentarios_relato(ocorrencia_id, criado_em, id) where not oculto;
alter table public.comentarios_relato enable row level security;
revoke all on public.comentarios_relato from public, anon, authenticated, service_role;
create policy comentarios_de_relato_publicado on public.comentarios_relato
  for select to anon, authenticated
  using (not oculto and exists (
    select 1 from public.ocorrencias o
     where o.id = comentarios_relato.ocorrencia_id and o.moderacao = 'publicado'
  ));

create view public.v_comentarios_publicos as
select c.id, c.ocorrencia_id, 'Equipe do Observatório'::text as autor, c.texto, c.criado_em
  from public.comentarios_relato c
  join public.ocorrencias o on o.id = c.ocorrencia_id
 where not c.oculto and o.moderacao = 'publicado';
grant select on public.v_comentarios_publicos to anon, authenticated;

create table public.remocoes_relato (
  ocorrencia_id uuid primary key references public.ocorrencias(id) on delete cascade,
  admin_id uuid references auth.users(id) on delete set null,
  motivo_privado text not null check (char_length(btrim(motivo_privado)) between 1 and 1000),
  criado_em timestamptz not null default now()
);
alter table public.remocoes_relato enable row level security;
revoke all on public.remocoes_relato from public, anon, authenticated, service_role;

create table public.outbox_notificacoes (
  id bigint generated always as identity primary key,
  ocorrencia_id uuid references public.ocorrencias(id) on delete set null,
  destinatario text,
  tipo text not null check (tipo = 'relato_removido_falso'),
  payload jsonb not null,
  criado_em timestamptz not null default now(),
  enviado_em timestamptz,
  tentativas integer not null default 0 check (tentativas >= 0),
  unique (ocorrencia_id, tipo)
);
alter table public.outbox_notificacoes enable row level security;
revoke all on public.outbox_notificacoes from public, anon, authenticated, service_role;

create function interno.limpa_destinatario_notificacao_ao_desvincular()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.autor_user_id is not null and new.autor_user_id is null then
    update public.outbox_notificacoes set destinatario = null where ocorrencia_id = new.id;
  end if;
  return new;
end
$$;
revoke all on function interno.limpa_destinatario_notificacao_ao_desvincular() from public, anon, authenticated, service_role;
create trigger ocorrencia_desvinculada_limpa_notificacao
  after update of autor_user_id on public.ocorrencias
  for each row when (old.autor_user_id is not null and new.autor_user_id is null)
  execute function interno.limpa_destinatario_notificacao_ao_desvincular();

-- A confirmação de remoção pertence ao autor autenticado e nunca é incluída na API pública.
create function public.cliente_motivo_remocao(p_ocorrencia_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select r.motivo_privado
    from public.remocoes_relato r
    join public.ocorrencias o on o.id = r.ocorrencia_id
   where r.ocorrencia_id = p_ocorrencia_id and o.autor_user_id = auth.uid()
$$;
revoke all on function public.cliente_motivo_remocao(uuid) from public, anon, service_role;
grant execute on function public.cliente_motivo_remocao(uuid) to authenticated;

-- Ocorrências públicas podem ser acompanhadas por UUID; somente relatos ainda publicados são retornados.
create or replace function public.acompanhar_ocorrencia(p_id uuid)
returns table (
  out_id uuid, out_protocolo text, out_titulo text, out_situacao public.situacao_ocorrencia,
  out_moderacao public.moderacao_ocorrencia, out_motivo_remocao text,
  out_publicado_em timestamptz, out_criado_em timestamptz,
  out_atualizacoes jsonb, out_respostas jsonb
)
language sql stable security definer set search_path = '' as $$
  select o.id, o.protocolo, o.titulo, o.situacao, o.moderacao, null::text,
         o.publicado_em, o.criado_em,
         coalesce((select jsonb_agg(jsonb_build_object(
           'id', a.id, 'tipo', a.tipo, 'situacao_nova', a.situacao_nova,
           'texto', a.texto, 'evidencia', a.evidencia, 'criado_em', a.criado_em
         ) order by a.criado_em, a.id) from public.atualizacoes a
           where a.ocorrencia_id = o.id and a.publica), '[]'::jsonb),
         coalesce((select jsonb_agg(jsonb_build_object(
           'id', r.id, 'autor_vinculo', r.autor_vinculo, 'texto', r.texto, 'criado_em', r.criado_em
         ) order by r.criado_em, r.id) from public.respostas r
           where r.ocorrencia_id = o.id and r.status = 'publicada'), '[]'::jsonb)
    from public.ocorrencias o
   where o.id = p_id and o.moderacao = 'publicado'
$$;

-- Migração mantém a rotina antiga somente como detalhe interno; a nova superfície exige sessão.
alter function public.registrar_ocorrencia(
  smallint, smallint, text, text, boolean, text, text, boolean, text,
  public.moderacao_ocorrencia, integer, uuid, bytea
) rename to registrar_ocorrencia_legado;
revoke all on function public.registrar_ocorrencia_legado(
  smallint, smallint, text, text, boolean, text, text, boolean, text,
  public.moderacao_ocorrencia, integer, uuid, bytea
) from public, anon, authenticated, service_role;

create function public.registrar_ocorrencia(
  p_municipio_id smallint, p_categoria_id smallint, p_titulo text, p_descricao text,
  p_anonimo boolean, p_nome text, p_whatsapp text,
  p_consentimento boolean, p_consentimento_versao text,
  p_moderacao public.moderacao_ocorrencia default 'publicado',
  p_retencao_dias integer default null,
  p_chave_idempotencia uuid default null,
  p_origem_hash bytea default null
) returns table (out_id uuid, out_protocolo text, out_repetida boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_gate text;
  v_existente public.ocorrencias;
  v_result record;
begin
  if v_user is null then raise exception 'sessão necessária' using errcode = '42501'; end if;
  v_gate := public.elegibilidade_publicacao();
  if v_gate is not null then raise exception 'conta não elegível para publicação' using errcode = '42501'; end if;
  if p_chave_idempotencia is null then raise exception 'chave de idempotência obrigatória' using errcode = '22023'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_chave_idempotencia::text, 0));
  select * into v_existente from public.ocorrencias
   where chave_idempotencia = p_chave_idempotencia for update;
  if found then
    if v_existente.autor_user_id is distinct from v_user then
      raise exception 'chave de idempotência já utilizada' using errcode = '23505';
    end if;
    if v_existente.municipio_id is distinct from p_municipio_id
       or v_existente.categoria_id is distinct from p_categoria_id
       or v_existente.titulo is distinct from btrim(p_titulo)
       or v_existente.descricao is distinct from btrim(p_descricao)
       or v_existente.anonimo is distinct from p_anonimo
       or ((p_nome is not null or p_whatsapp is not null) is distinct from exists (
         select 1 from public.contatos_privados c where c.ocorrencia_id = v_existente.id
       ))
       or exists (select 1 from public.contatos_privados c where c.ocorrencia_id = v_existente.id
         and (c.nome is distinct from nullif(btrim(p_nome), '')
           or c.whatsapp is distinct from nullif(btrim(p_whatsapp), '')
           or c.consentimento_atualizacoes is distinct from p_consentimento
           or c.consentimento_versao is distinct from p_consentimento_versao)) then
      raise exception 'chave de idempotência reutilizada com conteúdo diferente' using errcode = '23505';
    end if;
    return query select v_existente.id, v_existente.protocolo, true;
    return;
  end if;

  select * into v_result from public.registrar_ocorrencia_legado(
    p_municipio_id, p_categoria_id, p_titulo, p_descricao, p_anonimo, p_nome, p_whatsapp,
    p_consentimento, p_consentimento_versao, 'publicado', null,
    p_chave_idempotencia, p_origem_hash
  );
  update public.ocorrencias set autor_user_id = v_user, moderacao = 'publicado', publicado_em = coalesce(publicado_em, now())
   where id = v_result.out_id;
  return query select v_result.out_id, v_result.out_protocolo, false;
end
$$;
revoke all on function public.registrar_ocorrencia(
  smallint, smallint, text, text, boolean, text, text, boolean, text,
  public.moderacao_ocorrencia, integer, uuid, bytea
) from public, anon, service_role;
grant execute on function public.registrar_ocorrencia(
  smallint, smallint, text, text, boolean, text, text, boolean, text,
  public.moderacao_ocorrencia, integer, uuid, bytea
) to authenticated;

create function public.admin_remover_relato_falso(p_id uuid, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_antes public.ocorrencias;
  v_depois public.ocorrencias;
  v_email text;
  v_motivo text := nullif(btrim(p_motivo), '');
begin
  perform interno.exige_admin('moderador'::public.papel_admin);
  if v_motivo is null or char_length(v_motivo) > 1000 then
    raise exception 'motivo obrigatório' using errcode = '22023';
  end if;
  select * into v_antes from public.ocorrencias where id = p_id for update;
  if not found then raise exception 'relato não encontrado' using errcode = 'P0002'; end if;
  if v_antes.moderacao <> 'publicado' then raise exception 'relato indisponível' using errcode = '22023'; end if;

  select u.email into v_email from auth.users u where u.id = v_antes.autor_user_id;
  update public.ocorrencias
     set moderacao = 'removido', removido_em = clock_timestamp(),
         motivo_remocao = null, motivo_remocao_codigo = null
   where id = p_id returning * into v_depois;
  insert into public.remocoes_relato(ocorrencia_id, admin_id, motivo_privado)
    values (p_id, auth.uid(), v_motivo)
  on conflict (ocorrencia_id) do update
    set admin_id = excluded.admin_id, motivo_privado = excluded.motivo_privado, criado_em = clock_timestamp();
  update public.comentarios_relato set oculto = true where ocorrencia_id = p_id and not oculto;
  perform interno.registra_historico(p_id, 'relato_falso_removido', v_motivo,
    to_jsonb(v_antes) - 'autor_user_id', to_jsonb(v_depois) - 'autor_user_id');
  if v_email is not null then
    insert into public.outbox_notificacoes(ocorrencia_id, destinatario, tipo, payload)
      values (p_id, v_email, 'relato_removido_falso', jsonb_build_object('motivo', v_motivo))
    on conflict (ocorrencia_id, tipo) do update
      set destinatario = excluded.destinatario, payload = excluded.payload, enviado_em = null,
          tentativas = 0, criado_em = clock_timestamp();
  end if;
end
$$;
revoke all on function public.admin_remover_relato_falso(uuid, text) from public, anon, service_role;
grant execute on function public.admin_remover_relato_falso(uuid, text) to authenticated;

-- Desativa exclusão pública por UUID; remoção de conta apaga Auth e o FK preserva relatos sem autor.
revoke all on function public.solicitar_exclusao_ocorrencia(uuid, boolean) from public, anon, authenticated, service_role;
