import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const script = fileURLToPath(new URL("./gerar-politica-admin.mjs", import.meta.url));
const catalogo = JSON.parse(readFileSync(new URL("../src/lib/seguranca/papeis.json", import.meta.url), "utf8"));

it("gera SQL determinístico a partir das capacidades do catálogo", () => {
  const gerar = () => execFileSync(process.execPath, [script], { encoding: "utf8" });
  const sql = gerar();
  expect(gerar()).toBe(sql);
  expect(sql).toContain("interno.papel_tem_capacidade");
  for (const [papel, { capacidades }] of Object.entries(catalogo.papeis)) {
    const capacidadesSql = [...capacidades].sort().map(capacidade => `'${capacidade}'`).join(", ");
    expect(sql).toContain(`when '${papel}' then p_capacidade in (${capacidadesSql})`);
  }
});

it("mantém a política instalada na migração idêntica ao catálogo canônico", () => {
  const migration = readFileSync(new URL("../db/032_papeis_acesso_convites.sql", import.meta.url), "utf8");
  const inicioMarcador = "-- BEGIN GENERATED POLICY: src/lib/seguranca/papeis.json\n";
  const fimMarcador = "-- END GENERATED POLICY";
  const inicio = migration.indexOf(inicioMarcador);
  const fim = migration.indexOf(fimMarcador, inicio + inicioMarcador.length);
  expect(inicio).toBeGreaterThanOrEqual(0);
  expect(fim).toBeGreaterThan(inicio);
  const bloco = migration.slice(inicio + inicioMarcador.length, fim);
  const gerado = execFileSync(process.execPath, [script], { encoding: "utf8" });
  expect(bloco).toBe(gerado);
  expect(bloco).toContain("when 'consulta_dados' then p_capacidade in ('ler_dados_brutos')");
});

it("falha sem emitir SQL quando um papel referencia capacidade não declarada", () => {
  const diretorio = mkdtempSync(join(tmpdir(), "politica-admin-"));
  try {
    const arquivo = join(diretorio, "papeis.json");
    const invalido = structuredClone(catalogo);
    invalido.papeis.moderador.capacidades.push("capacidade_inexistente");
    writeFileSync(arquivo, JSON.stringify(invalido));
    const resultado = spawnSync(process.execPath, [script, arquivo], { encoding: "utf8" });
    expect(resultado.status).toBe(1);
    expect(resultado.stdout).toBe("");
    expect(resultado.stderr).toContain("capacidade_inexistente");
  } finally {
    rmSync(diretorio, { recursive: true, force: true });
  }
});
