import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const MIGRACOES = [
  ["20261208200000", "028_site_publico.sql"],
  ["20261208200100", "029_remover_tokens_limites.sql"],
  ["20261208200200", "030_identidade_clientes.sql"],
  ["20261208200300", "031_relato_autoria_comentarios.sql"],
  ["20261208200400", "032_papeis_acesso_convites.sql"],
  ["20261208200500", "033_sessoes_mfa_abuso.sql"],
  ["20261208200600", "034_imagens_privadas_clientes.sql"],
  ["20261208200700", "035_autorizacao_serializada.sql"],
].map(([versao, origem]) => ({
  versao,
  origem,
  destino: `${versao}_${origem.replace(/^\d+_/, "")}`,
}));

export async function sincronizarMigracoesSupabase({ raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), verificar = false } = {}) {
  const diretorio = path.join(raiz, "supabase", "migrations");
  await mkdir(diretorio, { recursive: true });
  const esperados = new Set(MIGRACOES.map((migracao) => migracao.destino));
  const atuais = new Set(await readdir(diretorio));
  const divergencias = [];
  for (const migracao of MIGRACOES) {
    const sql = await readFile(path.join(raiz, "db", migracao.origem), "utf8");
    const destino = path.join(diretorio, migracao.destino);
    if (verificar) {
      let atual;
      try { atual = await readFile(destino, "utf8"); } catch { atual = null; }
      if (atual !== sql) divergencias.push(migracao.destino);
    } else {
      await writeFile(destino, sql, "utf8");
    }
  }
  if (verificar) {
    for (const atual of atuais) if (!esperados.has(atual)) divergencias.push(`extra:${atual}`);
    if (divergencias.length) throw new Error(`Migrations Supabase divergentes: ${divergencias.join(", ")}`);
  }
  return MIGRACOES.map((migracao) => migracao.destino);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const verificar = process.argv.includes("--check");
    const arquivos = await sincronizarMigracoesSupabase({ verificar });
    console.log(`${verificar ? "Paridade confirmada" : "Migrations atualizadas"}: ${arquivos.length}`);
  } catch {
    console.error("Não foi possível sincronizar as migrations Supabase.");
    process.exitCode = 1;
  }
}
