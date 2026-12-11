import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ signOut: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  criarClienteSupabaseServidor: async () => ({ auth: { signOut: mock.signOut } }),
}));

import { POST } from "./route";

afterEach(() => vi.restoreAllMocks());
beforeEach(() => mock.signOut.mockReset());

function request(origin = "https://app.example") {
  return new Request("https://app.example/api/cliente/sair", {
    method: "POST", headers: { host: "app.example", origin },
  });
}

it("encerra a sessão local da conta autenticada", async () => {
  mock.signOut.mockResolvedValue({ error: null });
  const response = await POST(request());
  expect(response.status).toBe(200);
  expect(mock.signOut).toHaveBeenCalledWith({ scope: "local" });
});

it("rejeita origem externa antes de encerrar sessão", async () => {
  const response = await POST(request("https://outro.example"));
  expect(response.status).toBe(403);
  expect(mock.signOut).not.toHaveBeenCalled();
});
