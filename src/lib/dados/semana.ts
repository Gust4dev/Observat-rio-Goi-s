// Agregador puro dos últimos 7 dias. Os limiares dos pontos municipais e dos
// pares município–tema são aplicados antes da serialização.

export const LIMIAR_PONTO = 3;
export const LIMIAR_MANCHETE = 5;
export const MAX_PONTOS = 8;
export const JANELA_DIAS = 7;
const MAX_DESTAQUES = 5;

export type PontoSemana = { slug: string; nome: string; total: number };
export type DestaqueSemana = PontoSemana & { categoria: { slug: string; nome: string } };
export type ResumoSemana = {
  total: number;
  /** null quando total < LIMIAR_MANCHETE. */
  categoriaLider: { slug: string; nome: string; total: number } | null;
  pontos: PontoSemana[];
  destaques: DestaqueSemana[];
};
export type LinhaSemana = {
  municipio_slug: string;
  municipio_nome: string;
  categoria_slug: string;
  categoria_nome: string;
};

const porSlug = (a: { slug: string }, b: { slug: string }) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);
const porTotal = (a: PontoSemana, b: PontoSemana) => b.total - a.total || porSlug(a, b);

function contar(grupos: Map<string, PontoSemana>, slug: string, nome: string) {
  const grupo = grupos.get(slug) ?? { slug, nome, total: 0 };
  grupo.total += 1;
  grupos.set(slug, grupo);
}

export function agregarSemana(linhas: readonly LinhaSemana[]): ResumoSemana {
  const municipios = new Map<string, { ponto: PontoSemana; temas: Map<string, PontoSemana> }>();
  const categorias = new Map<string, PontoSemana>();
  for (const l of linhas) {
    const municipio = municipios.get(l.municipio_slug) ?? {
      ponto: { slug: l.municipio_slug, nome: l.municipio_nome, total: 0 },
      temas: new Map<string, PontoSemana>(),
    };
    municipio.ponto.total += 1;
    municipios.set(l.municipio_slug, municipio);
    contar(categorias, l.categoria_slug, l.categoria_nome);
    contar(municipio.temas, l.categoria_slug, l.categoria_nome);
  }
  const total = linhas.length;
  const pontos = [...municipios.values()]
    .map(({ ponto }) => ponto)
    .filter((m) => m.total >= LIMIAR_PONTO)
    .sort(porTotal)
    .slice(0, MAX_PONTOS);
  const destaques: DestaqueSemana[] = [];
  for (const { ponto, temas } of municipios.values()) {
    const tema = [...temas.values()].sort(porTotal)[0];
    if (tema && tema.total >= LIMIAR_PONTO) {
      destaques.push({ slug: ponto.slug, nome: ponto.nome, total: tema.total, categoria: { slug: tema.slug, nome: tema.nome } });
    }
  }
  const lider = [...categorias.values()].sort(porTotal)[0];
  return {
    total,
    categoriaLider: total >= LIMIAR_MANCHETE && lider ? { ...lider } : null,
    pontos,
    destaques: destaques.sort(porTotal).slice(0, MAX_DESTAQUES),
  };
}
