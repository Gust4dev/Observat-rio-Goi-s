import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ exigirAdmin: vi.fn(), Falha: class extends Error {
  constructor(readonly status: 401 | 403 | 428 | 503, readonly codigo: string) { super(codigo); }
} }));
vi.mock("@/lib/admin/autorizacao", () => ({
  exigirAdmin: mock.exigirAdmin,
  FalhaAutorizacaoAdmin: mock.Falha,
  respostaErroAutorizacaoAdmin: (error: InstanceType<typeof mock.Falha>) => Response.json({ erro: { codigo: error.codigo } }, { status: error.status }),
}));

import { handleEquipe } from "./equipe";

const id = "12345678-1234-4234-8234-123456789012";
const supabase = { rpc: vi.fn() };

function request(cota: number) {
  return new Request(`https://app.example/api/admin/equipe/${id}/cota`, {
    method: "POST",
    headers: { host: "app.example", origin: "https://app.example", "content-type": "application/json" },
    body: JSON.stringify({ cota }),
  });
}

function requestAcao(acao: string, body: unknown) {
  const path = acao === "listar" ? "" : acao === "convidar" ? "convidar" : `${id}/${acao}`;
  const method = acao === "listar" ? "GET" : "POST";
  return new Request(`https://app.example/api/admin/equipe/${path}`, {
    method,
    headers: method === "POST"
      ? { host: "app.example", origin: "https://app.example", "content-type": "application/json" }
      : { host: "app.example" },
    ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
  });
}

beforeEach(() => {
  supabase.rpc.mockReset().mockResolvedValue({ data: null, error: null });
  mock.exigirAdmin.mockReset().mockResolvedValue({ supabase });
});
afterEach(() => { vi.restoreAllMocks(); });

it("permite ao Dev ajustar cotas acima do limite legado de mil vagas", async () => {
  const response = await handleEquipe(request(2500), "cota", id);

  expect(response.status).toBe(200);
  expect(supabase.rpc).toHaveBeenCalledWith("admin_ajustar_cota_gestor", {
    p_gestor_id: id,
    p_max_moderadores: 2500,
  });
});

it.each([
  ["listar", undefined, "convidar_moderador"],
  ["convidar", { email: "moderador@example.test", chave_idempotencia: id }, "convidar_moderador"],
  ["papel", { papel: "moderador" }, "gerir_sistema"],
  ["desativar", {}, "gerir_sistema"],
  ["cota", { cota: 5 }, "gerir_sistema"],
  ["rotacionar-codigo", {}, "gerir_sistema"],
  ["recuperar-totp", {}, "gerir_sistema"],
] as const)("nega %s antes de qualquer operação downstream quando falta capacidade", async (acao, body, capacidade) => {
  mock.exigirAdmin.mockRejectedValueOnce(new mock.Falha(403, "permissao_insuficiente"));

  const response = await handleEquipe(requestAcao(acao, body), acao, acao === "listar" || acao === "convidar" ? undefined : id);

  expect(response.status).toBe(403);
  expect(mock.exigirAdmin).toHaveBeenCalledWith(capacidade);
  expect(supabase.rpc).not.toHaveBeenCalled();
});
