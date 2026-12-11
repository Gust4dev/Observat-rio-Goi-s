// Executa migrações + testes num Postgres embutido (PGlite), sem Docker.
//   npm i @electric-sql/pglite
//   node db/tests/run-pglite.mjs
// Aviso: PGlite não é o Supabase. Valida lógica, grants e RLS; não substitui um teste no projeto real.
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

import { verificarColunasViews } from './colunas-views.mjs';
const { PGlite } = await import(process.env.PGLITE_MODULE ? pathToFileURL(process.env.PGLITE_MODULE).href : '@electric-sql/pglite');

const dir = path.dirname(fileURLToPath(import.meta.url));
const ler = (f) => readFile(path.join(dir, f), 'utf8');
const arquivos = [
  '00_stub_supabase.sql', '../001_tipos_e_tabelas.sql', '../002_funcoes.sql',
  '../003_views.sql', '../004_rls_e_grants.sql', '../006_seed_categorias.sql', '../007_lacunas_do_desenho.sql',
  '../009_view_sem_busca.sql', '../010_acompanhamento_completo.sql', '../011_imagens_resilientes.sql', '../012_dados_painel.sql', '../014_imagens_publicas.sql', '../015_upload_imagens.sql', '../016_moderacao_imagens.sql',
  '../017_admin_mfa_equipe.sql',
];

const db = new PGlite();
for (const f of arquivos) {
  try {
    await db.exec(await ler(f));
    console.log('ok   ', path.basename(f));
  } catch (e) {
    console.error('ERRO ', path.basename(f), '->', e.message);
    process.exit(1);
  }
}

for (const t of ['rls_test.sql', 'migracao_007_test.sql', 'migracao_010_test.sql', 'migracao_011_test.sql', 'migracao_012_test.sql', 'migracao_014_test.sql', 'migracao_015_test.sql', 'migracao_016_test.sql', 'migracao_017_test.sql']) {
  try {
    // Suítes anteriores exercitam administradores que já concluíram MFA.
    await db.exec(`select set_config('request.jwt.claims','{"aal":"aal2"}',false)`);
    await db.exec(await ler(t));
    console.log('ok   ', t);
  } catch (e) {
    console.error('FALHA em', t, '->', e.message);
    process.exit(1);
  }
}
// ---- colunas das views públicas (db/colunas-publicas.json)
// 018 substitui a assinatura testada nas suítes históricas; exercitar o upgrade após elas.
try {
  await db.exec(await ler('../018_admin_operacoes.sql'));
  await db.exec(await ler('migracao_018_test.sql'));
  console.log('ok   ', '018_admin_operacoes.sql + migracao_018_test.sql');
} catch (e) {
  console.error('FALHA em migracao_018_test.sql ->', e.message);
  process.exit(1);
}
await db.exec(await ler('../019_supressao_indicadores.sql'));
await db.exec(await ler('migracao_019_test.sql'));
console.log('ok    migracao_019_test.sql');
await db.exec(await ler('../020_retencao_imagens.sql'));
await db.exec(await ler('migracao_020_test.sql'));
console.log('ok    migracao_020_test.sql');
await db.exec(await ler('../021_fila_moderacao_filtros.sql'));
await db.exec(await ler('migracao_021_test.sql'));
console.log('ok    migracao_021_test.sql');
await db.exec(await ler('../022_deduplicacao_participacao.sql'));
await db.exec(await ler('migracao_022_test.sql'));
console.log('ok    migracao_022_test.sql');
await db.exec(await ler('../023_totais_indicadores_suprimidos.sql'));
await db.exec(await ler('migracao_023_test.sql'));
console.log('ok    migracao_023_test.sql');
await db.exec(await ler('../024_auditoria_anonymizacao_admin.sql'));
await db.exec(await ler('migracao_024_test.sql'));
console.log('ok    migracao_024_test.sql');
await db.exec(await ler('../025_escala_fila_admin.sql'));
await db.exec(await ler('../026_fila_pos_publicacao.sql'));
await db.exec(await ler('migracao_026_test.sql'));
console.log('ok    migracao_026_test.sql');
await db.exec(await ler('../027_dados_gerados.sql'));
console.log('ok    027_dados_gerados.sql');
await db.exec(`
  create schema storage;
  create table storage.objects (bucket_id text not null, name text not null);
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon;
  grant select, insert, update, delete on storage.objects to anon;
  insert into storage.objects values ('bucket_alheio', 'privado.jpg');
`);
await db.exec(await ler('../028_site_publico.sql'));
await db.exec(await ler('migracao_028_test.sql'));
console.log('ok    migracao_028_test.sql');
await db.exec(await ler('../029_remover_tokens_limites.sql'));
await db.exec(await ler('migracao_029_test.sql'));
console.log('ok    migracao_029_test.sql');
await db.exec(await ler('../030_identidade_clientes.sql'));
await db.exec(await ler('migracao_030_test.sql'));
console.log('ok    migracao_030_test.sql');
await db.exec(await ler('../031_relato_autoria_comentarios.sql'));
try {
  const n = await verificarColunasViews(db, path.join(dir, '../colunas-publicas.json'));
  console.log('ok   ', 'colunas-views (' + n + ' views)');
} catch (e) {
  console.error('FALHA em colunas-views ->', e.message);
  process.exit(1);
}
// Uma autorização antiga diretamente na coluna sobrevive ao REVOKE da tabela.
await db.exec(`
  grant select (autor_user_id) on public.ocorrencias to authenticated;
  grant select (contato) on public.respostas to public;
  grant select (depois) on public.historico_moderacao to anon;
  grant select (name) on storage.objects to anon;
`);
await db.exec(await ler('../032_papeis_acesso_convites.sql'));
await db.exec(await ler('migracao_032_test.sql'));
console.log('ok    migracao_032_test.sql');
await db.exec(await ler('migracao_031_test.sql'));
console.log('ok    migracao_031_test.sql');
await db.exec(`
  create table auth.sessions (
    id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
    not_after timestamptz, factor_id uuid, aal text not null default 'aal1'
  );
  create table auth.mfa_factors (
    id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
    factor_type text not null, status text not null, created_at timestamptz not null default clock_timestamp()
  );
  create table auth.mfa_amr_claims (
    session_id uuid not null references auth.sessions(id) on delete cascade,
    authentication_method text not null, updated_at timestamptz not null,
    primary key (session_id, authentication_method)
  );
`);
await db.exec(await ler('../033_sessoes_mfa_abuso.sql'));
await db.exec(await ler('migracao_033_test.sql'));
console.log('ok    migracao_033_test.sql');
await db.exec(await ler('../034_imagens_privadas_clientes.sql'));
await db.exec(await ler('migracao_034_test.sql'));
console.log('ok    migracao_034_test.sql');
await db.exec(await ler('../035_autorizacao_serializada.sql'));
await db.exec(await ler('migracao_035_test.sql'));
console.log('ok    migracao_035_test.sql');
await db.exec(await ler('acesso_final_test.sql'));
console.log('ok    acesso_final_test.sql');

// ---- seeds (banco novo: os testes acima já inseriram municípios/ocorrências próprios)
{
  const falha = (m) => { console.error('FALHA em seed_test ->', m); process.exit(1); };
  const seeds = ['../008_seed_municipios.sql', '../seed/staging_ficticio.sql'];
  const contar = async (d, t) => Number((await d.query(`select count(*) as n from ${t}`)).rows[0].n);
  const todas = async (d) => [await contar(d, 'public.municipios'), await contar(d, 'public.ocorrencias'),
                              await contar(d, 'public.atualizacoes'), await contar(d, 'public.confirmacoes')];
  const sdb = new PGlite();
  try {
    for (const f of arquivos) await sdb.exec(await ler(f));
    await sdb.exec(await ler('../018_admin_operacoes.sql'));
    for (const f of seeds) await sdb.exec(await ler(f));
    await sdb.exec(await ler('seed_test.sql'));
    const antes = await todas(sdb);
    for (const f of seeds) await sdb.exec(await ler(f));   // reexecução não pode duplicar
    const depois = await todas(sdb);
    if (antes.join() !== depois.join()) falha(`reexecução duplicou dados: ${antes} -> ${depois}`);
    await sdb.exec(await ler('seed_test.sql'));
    console.log('ok   ', 'seed_test.sql (+ idempotência)', antes.join('/'));

    // trava: com uma ocorrência "real" presente, o seed precisa abortar e não inserir nada
    await sdb.exec('begin');
    await sdb.exec(`insert into public.ocorrencias (protocolo, municipio_id, categoria_id, titulo, descricao)
      select 'OG-26-0001', m.id, c.id, 'Ocorrência real', 'Descrição real com mais de vinte caracteres'
        from public.municipios m, public.categorias c limit 1`);
    let abortou = false;
    try { await sdb.exec(await ler('../seed/staging_ficticio.sql')); } catch (e) { abortou = /TRAVA DO SEED/.test(e.message); }
    await sdb.exec('rollback');
    if (!abortou) falha('a trava não abortou com ocorrência real presente');
    const apos = await contar(sdb, 'public.ocorrencias');
    if (apos !== 28) falha(`rollback da trava deixou ${apos} ocorrências`);
    console.log('ok   ', 'trava do seed');

    // resíduo anonimizado de exclusão a pedido não conta como dado real: o seed continua rodando
    await sdb.exec('begin');
    await sdb.exec(`insert into public.ocorrencias (protocolo, municipio_id, categoria_id, titulo, descricao, moderacao, motivo_remocao)
      select 'OG-26-0002', m.id, c.id, '[conteúdo removido a pedido do titular]', '[conteúdo removido a pedido do titular]', 'removido', 'Exclusão solicitada pelo titular'
        from public.municipios m, public.categorias c limit 1`);
    let tolerou = true;
    try { await sdb.exec(await ler('../seed/staging_ficticio.sql')); } catch { tolerou = false; }
    const comResiduo = await contar(sdb, 'public.ocorrencias');
    await sdb.exec('rollback');
    if (!tolerou) falha('a trava abortou por causa do resíduo anonimizado de exclusão');
    if (comResiduo !== 29) falha(`seed com resíduo deixou ${comResiduo} ocorrências (esperado 29)`);
    console.log('ok   ', 'trava tolera resíduo de exclusão a pedido');
  } catch (e) {
    falha(e.message);
  } finally {
    await sdb.close();
  }
}

// ---- 027 + seed gerado em banco novo (cadeia completa), idempotência e remoção
{
  const falha = (m) => { console.error('FALHA em dados gerados ->', m); process.exit(1); };
  const gdb = new PGlite();
  try {
    for (const f of arquivos) await gdb.exec(await ler(f));
    for (const f of ['../018_admin_operacoes.sql','../019_supressao_indicadores.sql','../020_retencao_imagens.sql','../021_fila_moderacao_filtros.sql',
      '../022_deduplicacao_participacao.sql','../023_totais_indicadores_suprimidos.sql','../024_auditoria_anonymizacao_admin.sql',
      '../025_escala_fila_admin.sql','../026_fila_pos_publicacao.sql','../027_dados_gerados.sql','../008_seed_municipios.sql']) await gdb.exec(await ler(f));
    await gdb.exec(await ler('../seed/demonstracao_gerada.sql'));
    const n1 = Number((await gdb.query('select count(*) as n from public.ocorrencias')).rows[0].n);
    await gdb.exec(await ler('../seed/demonstracao_gerada.sql'));
    const n2 = Number((await gdb.query('select count(*) as n from public.ocorrencias')).rows[0].n);
    if (n1 !== n2) falha(`reexecução do seed duplicou: ${n1} -> ${n2}`);
    await gdb.exec(await ler('demonstracao_gerada_test.sql'));
    console.log('ok   ', 'demonstracao_gerada_test.sql (+ idempotência)', n1, 'relatos');
    await gdb.exec(await ler('remocao_gerados_test.sql'));
    await gdb.exec(await ler('../seed/remover_gerados.sql'));
    await gdb.exec(await ler('remocao_gerados_depois_test.sql'));
    console.log('ok   ', 'remover_gerados.sql');
  } catch (e) {
    falha(e.message);
  } finally {
    await gdb.close();
  }
}

await db.close();
console.log('\nTODOS OS TESTES PASSARAM');

