import { describe, expect, it } from "vitest";
import { criarCorpoRegistro, permiteEditarAposErro } from "./fluxo";

describe("registro público", () => {
  it("envia somente dados do relato e chave de repetição", () => {
    const corpo = criarCorpoRegistro({ municipio: "goiania", categoria: "mobilidade", titulo: "Buraco na rua", descricao: "Há um buraco grande na avenida principal.", chaveIdempotencia: "7e3988aa-2c1e-4d9e-a8fa-455e84ce0634" });
    expect(corpo).toEqual({ municipio: "goiania", categoria: "mobilidade", titulo: "Buraco na rua", descricao: "Há um buraco grande na avenida principal.", chave_idempotencia: "7e3988aa-2c1e-4d9e-a8fa-455e84ce0634" });
    expect(corpo).not.toHaveProperty("token_hash");
    expect(corpo).not.toHaveProperty("turnstile");
  });
  it("permite corrigir dados que a API rejeitou", () => {
    expect(permiteEditarAposErro("entrada_invalida")).toBe(true);
    expect(permiteEditarAposErro("indisponivel")).toBe(false);
  });
});
