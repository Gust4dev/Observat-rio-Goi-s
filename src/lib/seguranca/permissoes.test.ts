import { describe, expect, it } from "vitest";
import catalogo from "./papeis.json";
import { capacidadesDoPapel, pode } from "./permissoes";

describe("permissões administrativas", () => {
  it("aplica todas as capacidades declaradas, negando as demais", () => {
    expect(Object.keys(catalogo.papeis).sort()).toEqual([
      "consulta_dados", "dev", "gestor", "moderador",
    ]);

    for (const [papel, definicao] of Object.entries(catalogo.papeis)) {
      expect(capacidadesDoPapel(papel)).toEqual(definicao.capacidades);
      for (const capacidade of Object.keys(catalogo.capacidades)) {
        expect(pode(papel, capacidade)).toBe(definicao.capacidades.includes(capacidade));
      }
    }
  });

  it("separa consulta de dados, moderação e gestão", () => {
    expect(capacidadesDoPapel("consulta_dados")).toEqual(["ler_dados_brutos"]);
    expect(pode("consulta_dados", "ler_contatos")).toBe(false);
    expect(capacidadesDoPapel("gestor")).toEqual([
      ...capacidadesDoPapel("moderador"), "convidar_moderador",
    ]);
    expect(pode("moderador", "ler_contatos")).toBe(true);
    expect(pode("gestor", "ler_contatos")).toBe(true);
    expect(pode("dev", "ler_contatos")).toBe(true);
    expect(pode("moderador", "ler_dados_brutos")).toBe(false);
    expect(pode("moderador", "convidar_moderador")).toBe(false);
    expect(pode("gestor", "gerir_sistema")).toBe(false);
    expect(capacidadesDoPapel("dev")).toEqual(Object.keys(catalogo.capacidades));
  });

  it("nega papéis e capacidades desconhecidos", () => {
    expect(capacidadesDoPapel("superadmin")).toEqual([]);
    expect(pode("superadmin", "ler_dados_brutos")).toBe(false);
    expect(pode("constructor", "ler_dados_brutos")).toBe(false);
    expect(pode("dev", "constructor")).toBe(false);
    expect(pode("dev", null)).toBe(false);
  });
});
