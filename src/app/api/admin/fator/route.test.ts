import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ lerEstado: vi.fn(), listFactors: vi.fn(), challenge: vi.fn(), verify: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/admin/autorizacao", () => ({
  FalhaAutorizacaoAdmin: class extends Error {
    constructor(readonly status: number, readonly codigo: string) { super(codigo); }
  },
  lerEstadoSessaoAdmin: mock.lerEstado,
  respostaErroAutorizacaoAdmin: (error: Error & { status?: number; codigo?: string }) =>
    Response.json({ erro: { codigo: error.codigo } }, { status: error.status ?? 500 }),
}));

import { POST } from "./route";

const factorId = "12345678-1234-4234-8234-123456789012";
const supabase = {
  auth: { mfa: { listFactors: mock.listFactors, challenge: mock.challenge, verify: mock.verify } },
  rpc: mock.rpc,
};

beforeEach(() => {
  mock.lerEstado.mockReset().mockResolvedValue({
    supabase, token: "token-sintetico",
    estado: { user_id: "22345678-1234-4234-8234-123456789012", session_id: "32345678-1234-4234-8234-123456789012", papel: "dev", fator: null, autorizado: false },
  });
  mock.listFactors.mockReset().mockResolvedValue({
    data: { all: [{ id: factorId, factor_type: "totp", status: "unverified" }], totp: [] }, error: null,
  });
  mock.challenge.mockReset().mockResolvedValue({ data: { id: "42345678-1234-4234-8234-123456789012" }, error: null });
  mock.verify.mockReset().mockResolvedValue({ data: { access_token: "totp-validado" }, error: null });
  mock.rpc.mockReset().mockResolvedValue({ data: true, error: null });
});
afterEach(() => vi.restoreAllMocks());

it("conclui o primeiro TOTP usando o fator ainda não verificado", async () => {
  const response = await POST(new Request("https://app.example/api/admin/fator", {
    method: "POST",
    headers: { host: "app.example", origin: "https://app.example", "content-type": "application/json" },
    body: JSON.stringify({ acao: "verificar_totp", fator_id: factorId, codigo: "123456" }),
  }));

  expect(response.status).toBe(200);
  expect(mock.challenge).toHaveBeenCalledWith({ factorId });
  expect(mock.verify).toHaveBeenCalledWith({ factorId, challengeId: "42345678-1234-4234-8234-123456789012", code: "123456" });
  expect(mock.rpc).toHaveBeenCalledWith("admin_verificar_totp");
});

it("rejeita corpos grandes antes de consultar os fatores do Supabase", async () => {
  const response = await POST(new Request("https://app.example/api/admin/fator", {
    method: "POST",
    headers: { host: "app.example", origin: "https://app.example", "content-type": "application/json" },
    body: JSON.stringify({ acao: "verificar_codigo", codigo: "a".repeat(5000) }),
  }));

  expect(response.status).toBe(400);
  expect(mock.lerEstado).not.toHaveBeenCalled();
  expect(mock.listFactors).not.toHaveBeenCalled();
});
