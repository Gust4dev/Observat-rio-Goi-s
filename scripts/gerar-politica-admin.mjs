import { readFileSync } from "node:fs";

const identificador = /^[a-z][a-z0-9_]*$/;

function registro(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function gerarPolitica({ papeis, capacidades }) {
  if (!registro(papeis) || !registro(capacidades) ||
      !Object.keys(papeis).length || !Object.keys(capacidades).length) {
    throw new Error("O catálogo deve declarar papéis e capacidades.");
  }
  for (const capacidade of Object.keys(capacidades)) {
    if (!identificador.test(capacidade)) throw new Error(`Capacidade inválida: ${capacidade}`);
  }
  const regras = Object.keys(papeis).sort().map(papel => {
    const definicao = papeis[papel];
    if (!identificador.test(papel) || !registro(definicao) || !Array.isArray(definicao.capacidades)) {
      throw new Error(`Papel inválido: ${papel}`);
    }

    for (const capacidade of definicao.capacidades) {
      if (typeof capacidade !== "string" || !Object.hasOwn(capacidades, capacidade)) {
        throw new Error(`Capacidade não declarada em ${papel}: ${String(capacidade)}`);
      }
    }
    const nomes = [...new Set(definicao.capacidades)].sort().map(nome => `'${nome}'`);
    const regra = nomes.length ? `p_capacidade in (${nomes.join(", ")})` : "false";
    return `    when '${papel}' then ${regra}`;
  });

  return [
    "-- Gerado por scripts/gerar-politica-admin.mjs a partir de src/lib/seguranca/papeis.json.",
    "create or replace function interno.papel_tem_capacidade(p_papel text, p_capacidade text)",
    "returns boolean language sql immutable set search_path = ''",
    "as $$",
    "  select coalesce(case p_papel",
    ...regras,
    "    else false",
    "  end, false)",
    "$$;",
    "revoke all on function interno.papel_tem_capacidade(text, text) from public;",
    "",
  ].join("\n");
}

try {
  const arquivo = process.argv[2] ?? new URL("../src/lib/seguranca/papeis.json", import.meta.url);
  const catalogo = JSON.parse(readFileSync(arquivo, "utf8"));
  process.stdout.write(gerarPolitica(catalogo));
} catch (erro) {
  process.stderr.write(`Falha ao gerar política administrativa. ${erro.message}\n`);
  process.exitCode = 1;
}
