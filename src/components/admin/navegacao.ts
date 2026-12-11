import { pode } from "@/lib/seguranca/permissoes";

export function navegacaoAdmin(papel: unknown) {
  return {
    relatos: pode(papel, "ler_relatos_moderacao"),
    dadosBrutos: pode(papel, "ler_dados_brutos"),
    contatos: pode(papel, "ler_contatos"),
    equipe: pode(papel, "convidar_moderador") || pode(papel, "gerir_sistema"),
  };
}
