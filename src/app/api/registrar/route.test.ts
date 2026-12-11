import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { respostaErro } from "@/lib/registro/erros";

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

const mock = vi.hoisted(() => ({ getUser: vi.fn(), getSession: vi.fn(), rpc: vi.fn(), registrarRpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  criarClienteSupabaseServidor: async () => ({
    auth: { getUser: mock.getUser, getSession: mock.getSession },
    rpc: mock.rpc,
  }),
}));
vi.mock("@/lib/registro/servidor", () => ({
  configServidor: () => ({}),
  rpc: mock.registrarRpc,
}));
vi.mock("@/lib/registro/http", () => ({
  entradaHttp: async () => ({
    municipio: "anapolis", categoria: "saude", titulo: "Posto sem atendimento",
    descricao: "O posto está sem atendimento desde a semana passada.",
    chave_idempotencia: "7419b75e-86a9-4e4a-8a1a-9fb13f701a1e",
  }),
  resolverReferencia: async (tabela: string) => tabela === "municipios" ? 1 : 2,
  respostaPrivada: (corpo: unknown, status = 200) => Response.json(corpo, { status }),
  falhaHttp: (erro: unknown) => respostaErro(erro),
}));

import { POST } from "./route";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  mock.getUser.mockResolvedValue({ data: { user: null } });
  mock.getSession.mockResolvedValue({ data: { session: null } });
  mock.rpc.mockResolvedValue({ data: null, error: null });
  mock.registrarRpc.mockResolvedValue([{ out_id: "7419b75e-86a9-4e4a-8a1a-9fb13f701a1e", out_protocolo: "OG-TESTE", out_repetida: false }]);
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

it("rejeita origem externa antes de interpretar um pedido de publicação", async () => {
  const request = new Request("https://app.test/api/registrar", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://evil.test",
    },
    body: "não-json",
  });

  const response = await POST(request);

  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({ erro: { codigo: "origem_invalida" } });
});

it("exige uma sessão autenticada antes de publicar", async () => {
  const response = await POST(new Request("https://app.test/api/registrar", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://app.test", host: "app.test" },
    body: JSON.stringify({
      municipio: "anapolis",
      categoria: "saude",
      titulo: "Posto sem atendimento",
      descricao: "O posto está sem atendimento desde a semana passada.",
      chave_idempotencia: "7419b75e-86a9-4e4a-8a1a-9fb13f701a1e",
    }),
  }));

  expect(response.status).toBe(401);
  expect(await response.json()).toMatchObject({ erro: { codigo: "autenticacao_necessaria" } });
  expect(mock.rpc).not.toHaveBeenCalled();
});

it("retorna só o recibo público, sem vínculo nem dados da conta", async () => {
  mock.getUser.mockResolvedValue({ data: { user: { id: "7419b75e-86a9-4e4a-8a1a-9fb13f701a1e", email: "pessoa@example.test" } } });
  mock.getSession.mockResolvedValue({ data: { session: { access_token: "token-sintetico" } } });

  const response = await POST(new Request("https://app.test/api/registrar", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://app.test", host: "app.test" },
    body: "{}",
  }));
  const payload = await response.json();

  expect(response.status).toBe(201);
  expect(payload).toEqual({ id: "7419b75e-86a9-4e4a-8a1a-9fb13f701a1e", protocolo: "OG-TESTE", confirmacao: "Relato recebido." });
  expect(JSON.stringify(payload)).not.toMatch(/autor_user_id|cliente_id|email|telefone|pessoa@example\.test/i);
});
