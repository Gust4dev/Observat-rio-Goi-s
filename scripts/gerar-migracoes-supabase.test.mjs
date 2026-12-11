import { expect, it } from "vitest";
import { MIGRACOES, sincronizarMigracoesSupabase } from "./gerar-migracoes-supabase.mjs";

it("mantém as migrations do CLI idênticas às fontes testadas pelo PGlite", async () => {
  expect(MIGRACOES.map(({ origem }) => origem)).toEqual([
    "028_site_publico.sql",
    "029_remover_tokens_limites.sql",
    "030_identidade_clientes.sql",
    "031_relato_autoria_comentarios.sql",
    "032_papeis_acesso_convites.sql",
    "033_sessoes_mfa_abuso.sql",
    "034_imagens_privadas_clientes.sql",
    "035_autorizacao_serializada.sql",
  ]);
  await expect(sincronizarMigracoesSupabase({ verificar: true })).resolves.toHaveLength(8);
});
