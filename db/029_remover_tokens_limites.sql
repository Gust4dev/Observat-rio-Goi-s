begin;

-- The active site tracks records by public UUID. Remove the obsolete token store.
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

-- A exclusão por UUID deixou de ser um fluxo público aprovado. Feche já a assinatura
-- antiga, sem aguardar a nova política de autoria da migration 031.
revoke all on function public.solicitar_exclusao_ocorrencia(uuid, boolean)
  from public, anon, authenticated, service_role;

drop function if exists public.acompanhar_por_token(bytea);
drop function if exists public.solicitar_exclusao_por_token(bytea, boolean);
drop function if exists public.consultar_slot_imagem(bytea, smallint, text, text);
drop function if exists public.registrar_imagem(bytea, smallint, text, text, integer, text, text);
drop function if exists public.registrar_imagem(bytea, smallint, text, text, integer, text);
drop function if exists public.registrar_imagem(bytea, smallint, text, text, integer);
drop function if exists public.registrar_ocorrencia(smallint, smallint, text, text, boolean, text, text, boolean, text, bytea, public.moderacao_ocorrencia, integer, uuid, bytea);
drop function if exists public.consumir_limite(bytea, interval, integer);
drop function if exists public.triagem_sinais(text, text, bytea, interval, integer);
-- O token deixou de participar do fluxo, mas seu histórico preexistente pertence ao
-- operador. Preserve os registros e feche qualquer acesso pela API.
alter table public.tokens_gestao enable row level security;
revoke all on public.tokens_gestao from public, anon, authenticated, service_role;

commit;
