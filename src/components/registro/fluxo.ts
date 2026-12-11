export type CorpoRegistroEntrada = {
  municipio: string; categoria: string; titulo: string; descricao: string;
  chaveIdempotencia: string;
};
export type CorpoRegistro = { municipio: string; categoria: string; titulo: string; descricao: string; chave_idempotencia: string };
export function criarCorpoRegistro(dados: CorpoRegistroEntrada): CorpoRegistro {
  return { municipio: dados.municipio, categoria: dados.categoria, titulo: dados.titulo, descricao: dados.descricao, chave_idempotencia: dados.chaveIdempotencia };
}
export function permiteEditarAposErro(codigo: string | undefined): boolean { return codigo === "entrada_invalida"; }
