import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({
  getUser: vi.fn(), getSession: vi.fn(), rpc: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  criarClienteSupabaseServidor: async () => ({ auth: { getUser: mock.getUser, getSession: mock.getSession }, rpc: mock.rpc }),
}));

import { exigirAdmin, FalhaAutorizacaoAdmin } from "./autorizacao";

const userId = "12345678-1234-4234-8234-123456789012";
const sessionId = "12345678-1234-4234-8234-123456789013";
const authorized = { user_id: userId, session_id: sessionId, papel: "moderador", fator: "codigo", autorizado: true, desafio_pendente: false, bloqueado_ate: null };

beforeEach(() => {
  mock.getUser.mockResolvedValue({ data: { user: { id: userId } }, error: null });
  mock.getSession.mockResolvedValue({ data: { session: { access_token: "jwt" } }, error: null });
  mock.rpc.mockReset().mockImplementation(async (name: string) => ({
    data: name === "admin_contabilizar_requisicao" ? authorized : authorized,
    error: null,
  }));
});
afterEach(() => { vi.restoreAllMocks(); });

it("requires a validated cookie session and never accepts a missing user", async () => {
  mock.getUser.mockResolvedValue({ data: { user: null }, error: null });
  await expect(exigirAdmin("comentar_relato")).rejects.toMatchObject({ status: 401 });
  expect(mock.rpc).not.toHaveBeenCalled();
});

it.each([
  [{ ...authorized, fator: null, autorizado: false }, 428],
  [{ ...authorized, desafio_pendente: true, autorizado: false }, 428],
  [{ ...authorized, bloqueado_ate: new Date(Date.now() + 60_000).toISOString(), autorizado: false }, 403],
  [{ ...authorized, user_id: "12345678-1234-4234-8234-123456789099", autorizado: false }, 403],
])("denies missing factor, challenge, block, and revoked session/role state", async (state, status) => {
  mock.rpc.mockResolvedValue({ data: state, error: null });
  await expect(exigirAdmin("comentar_relato")).rejects.toMatchObject({ status });
});

it("checks role capability after atomic request accounting", async () => {
  mock.rpc.mockImplementation(async (name: string) => ({
    data: name === "admin_contabilizar_requisicao" ? authorized : authorized,
    error: null,
  }));
  await expect(exigirAdmin("gerir_sistema")).rejects.toMatchObject({ status: 403, codigo: "permissao_insuficiente" });
  expect(mock.rpc.mock.calls.map(([name]) => name)).toEqual(["admin_estado_sessao", "admin_contabilizar_requisicao"]);
});

it("denies a challenge created while counting this request", async () => {
  mock.rpc.mockImplementation(async (name: string) => ({
    data: name === "admin_contabilizar_requisicao" ? { ...authorized, desafio_pendente: true, autorizado: false } : authorized,
    error: null,
  }));
  await expect(exigirAdmin("comentar_relato")).rejects.toBeInstanceOf(FalhaAutorizacaoAdmin);
  await expect(exigirAdmin("comentar_relato")).rejects.toMatchObject({ status: 428, codigo: "desafio_admin_pendente" });
});
