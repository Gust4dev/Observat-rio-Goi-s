import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AcompanharClient, consultarMotivoPrivado } from "./AcompanharClient";
describe("acompanhamento público", () => {
  it("pede o UUID público e oferece consulta explícita", () => {
    const html = renderToStaticMarkup(createElement(AcompanharClient));
    expect(html).toContain("ID público do relato"); expect(html).toContain("Consultar");
    expect(html).toContain("Cole o UUID do relato");
  });
  it("consulta pelo ID público sem permitir excluir ou editar o relato", () => {
    const fonte = readFileSync("src/components/registro/AcompanharClient.tsx", "utf8");
    expect(fonte).toContain('body: JSON.stringify({ id })');
    expect(fonte).not.toContain("/api/excluir");
    expect(fonte).not.toContain("/api/admin");
  });
  it("oferece consulta separada para o autor de um relato removido", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const html = renderToStaticMarkup(createElement(AcompanharClient, { idInicial: id }));
    expect(html).toContain(`value="${id}"`);
    expect(html).toContain("Consultar motivo privado");
    expect(html).not.toMatch(/<button[^>]*\bdisabled=""[^>]*>Consultar motivo privado/);
  });
  it("só mostra um motivo devolvido pela API privada", async () => {
    const request = async (url: string | URL | Request, init?: RequestInit) => {
      expect(url).toBe("/api/cliente/relatos/relato/motivo-remocao");
      expect(init).toMatchObject({ credentials: "same-origin", cache: "no-store" });
      return Response.json({ motivo: "Informação incorreta" });
    };
    await expect(consultarMotivoPrivado("relato", request)).resolves.toEqual({ estado: "encontrado", motivo: "Informação incorreta" });
    await expect(consultarMotivoPrivado("relato", async () => new Response(null, { status: 404 }))).resolves.toEqual({ estado: "ausente" });
    await expect(consultarMotivoPrivado("relato", async () => new Response(null, { status: 401 }))).resolves.toEqual({ estado: "entrar" });
  });
});
