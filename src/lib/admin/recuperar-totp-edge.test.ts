import { expect, it, vi } from "vitest";
import { atenderRecuperacaoTotp, recuperarTotp } from "../../../supabase/functions/recuperar-totp/recuperacao";

const usuario = "53000000-0000-4000-8000-000000000003";
const fator = "53000000-0000-4000-8000-000000000021";

function dependencias() {
  return {
    iniciar: vi.fn().mockResolvedValue({ data: fator, error: null }),
    excluir: vi.fn().mockResolvedValue({ error: null }),
    finalizar: vi.fn().mockResolvedValue({ data: true, error: null }),
  };
}

it("rejeita requisições sem JWT antes de tocar no corpo ou chamar Auth", async () => {
  const executar = vi.fn();
  const req = new Request("https://example.test", { method: "POST", body: "x".repeat(2048) });
  const resposta = await atenderRecuperacaoTotp(req, executar);
  expect(resposta.status).toBe(401);
  expect(req.bodyUsed).toBe(false);
  expect(executar).not.toHaveBeenCalled();
});

it("recusa corpos acima de 1024 bytes, inclusive com tamanho declarado menor", async () => {
  const executar = vi.fn();
  const req = new Request("https://example.test", {
    method: "POST",
    body: " ".repeat(1024) + JSON.stringify({ usuario_id: usuario }),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer cabecalho.payload.assinatura",
      "Content-Length": "100",
    },
  });
  const resposta = await atenderRecuperacaoTotp(req, executar);
  expect(resposta.status).toBe(413);
  expect(await resposta.json()).toEqual({ error: "invalid_request" });
  expect(executar).not.toHaveBeenCalled();
});

it("entrega ao Auth apenas solicitações com um UUID e dentro do limite", async () => {
  const executar = vi.fn().mockResolvedValue(200);
  const req = new Request("https://example.test", {
    method: "POST",
    body: JSON.stringify({ usuario_id: usuario }),
    headers: { "Content-Type": "application/json", Authorization: "Bearer cabecalho.payload.assinatura" },
  });
  expect((await atenderRecuperacaoTotp(req, executar)).status).toBe(200);
  expect(executar).toHaveBeenCalledWith("cabecalho.payload.assinatura", usuario);
});

it("só chama a API privilegiada após o RPC autorizar o Dev", async () => {
  const deps = dependencias();
  deps.iniciar.mockResolvedValue({ data: null, error: { code: "42501" } });
  expect(await recuperarTotp(usuario, deps)).toBe(403);
  expect(deps.excluir).not.toHaveBeenCalled();
  expect(deps.finalizar).not.toHaveBeenCalled();
});

it("exclui o fator identificado pelo banco e só depois libera novo cadastro", async () => {
  const deps = dependencias();
  expect(await recuperarTotp(usuario, deps)).toBe(200);
  expect(deps.excluir).toHaveBeenCalledWith(usuario, fator);
  expect(deps.finalizar).toHaveBeenCalledWith(usuario, fator);
  expect(deps.excluir.mock.invocationCallOrder[0]).toBeLessThan(deps.finalizar.mock.invocationCallOrder[0]);
});

it("mantém a recuperação pendente em falhas do Auth e permite repetir a exclusão", async () => {
  const deps = dependencias();
  deps.excluir.mockResolvedValueOnce({ error: { code: "unexpected_failure" } });
  expect(await recuperarTotp(usuario, deps)).toBe(503);
  expect(deps.finalizar).not.toHaveBeenCalled();
  deps.excluir.mockResolvedValueOnce({ error: { code: "mfa_factor_not_found" } });
  expect(await recuperarTotp(usuario, deps)).toBe(200);
  expect(deps.finalizar).toHaveBeenCalledOnce();
});
