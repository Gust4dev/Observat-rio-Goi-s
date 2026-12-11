import { afterEach, describe, expect, it, vi } from "vitest";
import { adminRequest } from "./admin-api";

afterEach(() => vi.unstubAllGlobals());

describe("API administrativa do navegador", () => {
  it("envia cookies da sessão e proteção contra CSRF ao publicar comentário", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await adminRequest("/api/admin/ocorrencias/abc/comentarios", { texto: "Comentário público" });

    expect(fetchMock).toHaveBeenCalledWith("/api/admin/ocorrencias/abc/comentarios", expect.objectContaining({
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json", "X-Observatorio-CSRF": "1" },
      body: JSON.stringify({ texto: "Comentário público" }),
    }));
  });

  it("preserva o código do desafio e não reenvia a operação administrativa", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ erro: { codigo: "desafio_admin_pendente" } }, { status: 428 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(adminRequest("/api/admin/ocorrencias/abc/remover-falso", { motivo: "Relato falso." })).rejects.toMatchObject({
      status: 428, codigo: "desafio_admin_pendente",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("distingue sessão expirada de falha do serviço", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ erro: { codigo: "autenticacao_necessaria" } }, { status: 401 }))
      .mockResolvedValueOnce(Response.json({ erro: { codigo: "indisponivel" } }, { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(adminRequest("/api/admin/sessao")).rejects.toMatchObject({ status: 401, message: expect.stringContaining("Entre novamente") });
    await expect(adminRequest("/api/admin/fila")).rejects.toMatchObject({ status: 503, message: expect.stringContaining("indisponível") });
  });
});
