import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";
import { gerarManifestoVercel } from "./vercel-output-manifest.mjs";

function criarSaidaValida(saida) {
  mkdirSync(join(saida, "static"), { recursive: true });
  writeFileSync(join(saida, "config.json"), JSON.stringify({ version: 3 }));
  writeFileSync(join(saida, "static", "index.html"), "<main>ok</main>");
}

function criarLinkDiretorio(destino, link) {
  symlinkSync(destino, link, process.platform === "win32" ? "junction" : "dir");
}

it("gera um inventário determinístico dos arquivos publicáveis", async () => {
  const raiz = mkdtempSync(join(tmpdir(), "vercel-output-"));
  try {
    const saida = join(raiz, "output");
    criarSaidaValida(saida);
    const caminhoManifesto = join(raiz, "manifest.json");

    const resultado = await gerarManifestoVercel(saida, caminhoManifesto);

    expect(resultado.arquivos).toEqual(["config.json", "static/index.html"]);
    expect(JSON.parse(readFileSync(caminhoManifesto, "utf8")).arquivos).toEqual(["config.json", "static/index.html"]);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

it("recusa um diretório vazio ou um Build Output API sem artefatos", async () => {
  const raiz = mkdtempSync(join(tmpdir(), "vercel-output-incomplete-"));
  try {
    const saida = join(raiz, "output");
    mkdirSync(saida);
    await expect(gerarManifestoVercel(saida, join(raiz, "empty.json"))).rejects.toThrow("config.json");

    writeFileSync(join(saida, "config.json"), JSON.stringify({ version: 3 }));
    await expect(gerarManifestoVercel(saida, join(raiz, "config-only.json"))).rejects.toThrow("não contém artefatos");
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

it("recusa builds.json que registre falha, mesmo com arquivos estáticos", async () => {
  const raiz = mkdtempSync(join(tmpdir(), "vercel-output-failed-"));
  try {
    const saida = join(raiz, "output");
    criarSaidaValida(saida);
    writeFileSync(join(saida, "builds.json"), JSON.stringify({ error: { code: "build_failed" } }));
    await expect(gerarManifestoVercel(saida, join(raiz, "manifest.json"))).rejects.toThrow("registrou uma falha");
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

it("aceita e inventaria symlinks que apontam para dentro da saída", async () => {
  const raiz = mkdtempSync(join(tmpdir(), "vercel-output-symlink-interno-"));
  try {
    const saida = join(raiz, "output");
    criarSaidaValida(saida);
    const funcao = join(saida, "functions", "route.func");
    mkdirSync(funcao, { recursive: true });
    writeFileSync(join(funcao, "index.js"), "export default () => 'ok';");
    criarLinkDiretorio(funcao, join(saida, "functions", "route-alias.func"));

    const resultado = await gerarManifestoVercel(saida, join(raiz, "manifest.json"));

    expect(resultado.arquivos).toContain("functions/route-alias.func");
    expect(resultado.arquivos).toContain("functions/route.func/index.js");
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

it("recusa symlinks que escapam da saída", async () => {
  const raiz = mkdtempSync(join(tmpdir(), "vercel-output-symlink-externo-"));
  try {
    const saida = join(raiz, "output");
    criarSaidaValida(saida);
    const externo = join(raiz, "fora");
    mkdirSync(externo);
    criarLinkDiretorio(externo, join(saida, "static", "fora"));

    await expect(gerarManifestoVercel(saida, join(raiz, "manifest.json"))).rejects.toThrow("fora da saída");
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

it.each([
  [".env", "token=fixture"],
  ["docs/plano.md", "plano local"],
  ["tests/fixture.sql", "fixture"],
  ["src/segredo.js", "SUPABASE_SERVICE_ROLE_KEY"],
])("recusa conteúdo protegido no artefato: %s", async (caminho, conteudo) => {
  const raiz = mkdtempSync(join(tmpdir(), "vercel-output-invalid-"));
  try {
    const saida = join(raiz, "output");
    criarSaidaValida(saida);
    const arquivo = join(saida, caminho);
    mkdirSync(dirname(arquivo), { recursive: true });
    writeFileSync(arquivo, conteudo);

    await expect(gerarManifestoVercel(saida, join(raiz, "manifest.json"))).rejects.toThrow();
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});
