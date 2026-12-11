import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ lerEstado: vi.fn(), listFactors: vi.fn() }));
vi.mock("@/lib/admin/autorizacao", () => ({
  lerEstadoSessaoAdmin: mock.lerEstado,
  respostaErroAutorizacaoAdmin: (error: Error) => Response.json({ erro: { codigo: error.message } }, { status: 503 }),
}));

import { GET } from "./route";

beforeEach(() => {
  mock.lerEstado.mockReset().mockResolvedValue({
    token: "token-sintetico",
    estado: { user_id: "22345678-1234-4234-8234-123456789012", session_id: "32345678-1234-4234-8234-123456789012", papel: "dev", fator: null, autorizado: false },
    supabase: { auth: { mfa: { listFactors: mock.listFactors } } },
  });
  mock.listFactors.mockReset().mockResolvedValue({
    data: { all: [{ id: "42345678-1234-4234-8234-123456789012", factor_type: "totp", status: "verified" }], totp: [{ id: "42345678-1234-4234-8234-123456789012", status: "verified" }] },
    error: null,
  });
});
afterEach(() => vi.restoreAllMocks());

it("reconhece o TOTP Supabase existente para o admin provar e adotar", async () => {
  const response = await GET();
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ fator: "totp", autorizado: false });
  expect(mock.listFactors).toHaveBeenCalledOnce();
});

it("não consulta nem revela fatores para uma sessão sem papel administrativo", async () => {
  mock.lerEstado.mockResolvedValueOnce({ token: null, estado: { autorizado: false }, supabase: { auth: { mfa: { listFactors: mock.listFactors } } } });
  const response = await GET();
  expect(await response.json()).toEqual({ autorizado: false });
  expect(mock.listFactors).not.toHaveBeenCalled();
});
