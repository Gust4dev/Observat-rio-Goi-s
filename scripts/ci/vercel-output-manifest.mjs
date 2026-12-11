import { readdir, readFile, realpath, writeFile } from "node:fs/promises";
import { basename, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const raizProjeto = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const saidaPadrao = join(raizProjeto, ".vercel", "output");
const manifestoPadrao = join(raizProjeto, ".vercel", "deployment-manifest.json");
const caminhosProibidos = [
  /(^|\/)\.env(?:\.[^/]*)?$/i,
  /(^|\/)(?:docs|db\/tests|scripts|supabase\/functions|__tests__|tests|fixtures)(\/|$)/i,
  /\.(?:test|spec)\.[^/]+$/i,
  /(?:^|\/)(?:recovery[-_ ]?secret|recovery[-_ ]?codes?)\.[^/]+$/i,
];
const nomesDeSegredo = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SECRET_KEY",
  "SUPABASE_ACCESS_TOKEN",
  "ADMIN_BOOTSTRAP_PASSWORD",
];

function destinoDentroDaSaida(raiz, destino) {
  const caminhoRelativo = relative(raiz, destino);
  return caminhoRelativo === ""
    || (caminhoRelativo !== ".." && !caminhoRelativo.startsWith(`..${sep}`) && !isAbsolute(caminhoRelativo));
}

async function listar(raiz, atual = raiz) {
  const entradas = await readdir(atual, { withFileTypes: true });
  const arquivos = [];
  for (const entrada of entradas) {
    const absoluto = join(atual, entrada.name);
    if (entrada.isDirectory()) arquivos.push(...await listar(raiz, absoluto));
    else if (entrada.isFile()) arquivos.push(relative(raiz, absoluto).split(sep).join("/"));
    else if (entrada.isSymbolicLink()) {
      let destino;
      try {
        destino = await realpath(absoluto);
      } catch {
        throw new Error(`Link simbólico inválido na saída: ${relative(raiz, absoluto).split(sep).join("/")}`);
      }
      if (!destinoDentroDaSaida(raiz, destino)) {
        throw new Error(`Link simbólico fora da saída: ${relative(raiz, absoluto).split(sep).join("/")}`);
      }
      arquivos.push(relative(raiz, absoluto).split(sep).join("/"));
    }
  }
  return arquivos;
}

export async function gerarManifestoVercel(diretorioSaida, arquivoManifesto) {
  const raiz = resolve(diretorioSaida);
  const manifesto = resolve(arquivoManifesto);
  const arquivos = (await listar(raiz)).sort();
  const configPath = join(raiz, "config.json");
  if (!arquivos.includes("config.json")) throw new Error("A saída não contém config.json do Build Output API.");
  let config;
  try { config = JSON.parse(await readFile(configPath, "utf8")); }
  catch { throw new Error("config.json do Build Output API está inválido."); }
  if (!config || typeof config !== "object" || config.version !== 3) {
    throw new Error("A saída não usa Build Output API versão 3.");
  }
  if (!arquivos.some(caminho => /^(?:static|functions|services)\//.test(caminho))) {
    throw new Error("A saída não contém artefatos estáticos, funções ou serviços.");
  }
  if (arquivos.includes("builds.json")) {
    let builds;
    try {
      builds = JSON.parse(await readFile(join(raiz, "builds.json"), "utf8"));
    } catch {
      throw new Error("builds.json da saída Vercel está inválido.");
    }
    if (builds?.error) throw new Error("O Vercel Build registrou uma falha em builds.json.");
  }
  const proibidos = arquivos.filter(caminho => caminhosProibidos.some(regra => regra.test(caminho)));
  if (proibidos.length) throw new Error(`A saída contém caminhos que não podem ser publicados: ${proibidos.join(", ")}`);

  for (const caminho of arquivos) {
    const conteudo = await readFile(join(raiz, caminho), "utf8").catch(() => "");
    const encontrado = nomesDeSegredo.find(nome => conteudo.includes(nome));
    if (encontrado) throw new Error(`A saída contém referência a credencial de servidor: ${basename(caminho)}`);
  }

  const resultado = {
    gerado_em: new Date().toISOString(),
    diretorio: relative(raizProjeto, raiz).split(sep).join("/"),
    arquivos,
  };
  await writeFile(manifesto, `${JSON.stringify(resultado, null, 2)}\n`, { flag: "w" });
  return resultado;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const saida = resolve(process.argv[2] ?? saidaPadrao);
  const destino = resolve(process.argv[3] ?? manifestoPadrao);
  try {
    const manifesto = await gerarManifestoVercel(saida, destino);
    process.stdout.write(`Manifesto Vercel: ${manifesto.arquivos.length} arquivos; nenhum ambiente, fixture ou segredo de servidor encontrado.\n`);
  } catch (erro) {
    process.stderr.write(`Falha ao validar saída Vercel. ${erro.message}\n`);
    process.exitCode = 1;
  }
}
