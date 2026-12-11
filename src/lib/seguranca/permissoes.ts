import catalogo from "./papeis.json";

export type PapelAdmin = keyof typeof catalogo.papeis;
export type CapacidadeAdmin = keyof typeof catalogo.capacidades;

function papelConhecido(papel: unknown): papel is PapelAdmin {
  return typeof papel === "string" && Object.hasOwn(catalogo.papeis, papel);
}

function capacidadeConhecida(capacidade: unknown): capacidade is CapacidadeAdmin {
  return typeof capacidade === "string" && Object.hasOwn(catalogo.capacidades, capacidade);
}

export function capacidadesDoPapel(papel: unknown): readonly CapacidadeAdmin[] {
  if (!papelConhecido(papel)) return [];
  return catalogo.papeis[papel].capacidades.filter(capacidadeConhecida);
}

export function pode(papel: unknown, capacidade: unknown): boolean {
  return capacidadeConhecida(capacidade) && capacidadesDoPapel(papel).includes(capacidade);
}
