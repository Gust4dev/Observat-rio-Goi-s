import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ exigirAdmin: vi.fn(), Falha: class extends Error {
  constructor(readonly status: 401 | 403 | 428 | 503, readonly codigo: string) { super(codigo); }
} }));
vi.mock("@/lib/admin/autorizacao", () => ({
  exigirAdmin: mock.exigirAdmin,
  FalhaAutorizacaoAdmin: mock.Falha,
  respostaErroAutorizacaoAdmin: (error: InstanceType<typeof mock.Falha>) => Response.json({ erro: { codigo: error.codigo } }, { status: error.status }),
}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

import { handleAdmin } from "./http";
import { pode } from "@/lib/seguranca/permissoes";

const id = "12345678-1234-4234-8234-123456789012";
const client = { rpc: vi.fn() };
function request(path: string, method = "GET", body?: unknown) {
  return new Request(`https://app.example/api/admin/${path}`, {
    method,
    headers: {
      host: "app.example",
      ...(method === "POST" ? { origin: "https://app.example", "content-type": "application/json" } : {}),
    },
    ...(method !== "GET" && method !== "HEAD" && body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

beforeEach(() => {
  client.rpc.mockReset();
  mock.exigirAdmin.mockReset().mockResolvedValue({ supabase: client, token: "signed-user-token" });
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("uses the signed admin session for bounded report reads", async () => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json([{ id, criado_em: "2026-12-03T12:00:00Z", titulo: "Relato" }]));
  vi.stubGlobal("fetch", fetchMock);
  const response = await handleAdmin(request("fila?limite=1&ordem=recentes&moderacao=publicado"), "fila");
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ itens: [{ id, titulo: "Relato" }], proximo_cursor: null });
  expect(mock.exigirAdmin).toHaveBeenCalledWith("ler_relatos_moderacao");
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toContain("/rest/v1/ocorrencias?");
  expect(new Headers(init.headers).get("authorization")).toBe("Bearer signed-user-token");
  expect(new Headers(init.headers).get("apikey")).toBe("sb_publishable_test");
});

it.each([
  ["fila", "GET", "fila", undefined, "ler_relatos_moderacao"],
  ["dados brutos", "GET", "dados?colecao=ocorrencias", undefined, "ler_dados_brutos"],
  ["detalhe", "GET", `ocorrencias/${id}`, undefined, "ler_relatos_moderacao"],
  ["contato", "GET", `ocorrencias/${id}/contato`, undefined, "ler_contatos"],
  ["comentário", "POST", `ocorrencias/${id}/comentarios`, { texto: "Resposta" }, "comentar_relato"],
  ["remoção", "POST", `ocorrencias/${id}/remover-falso`, { motivo: "Falsidade" }, "remover_relato_falso"],
] as const)("nega %s antes de consulta ou mutação sem a capacidade exigida", async (_nome, method, path, body, capacidade) => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  mock.exigirAdmin.mockRejectedValueOnce(new mock.Falha(403, "permissao_insuficiente"));

  const action = path.startsWith("fila") ? "fila"
    : path.startsWith("dados") ? "dados"
      : path.includes("/contato") ? "contato"
        : path.includes("/comentarios") ? "comentario"
          : path.includes("/remover-falso") ? "remover-falso" : "detalhe";
  const response = await handleAdmin(request(path, method, body), action,
    path.startsWith("ocorrencias/") ? id : undefined);

  expect(response.status).toBe(403);
  expect(mock.exigirAdmin).toHaveBeenCalledWith(capacidade);
  expect(client.rpc).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

it("audits contact reads through the dedicated RPC", async () => {
  client.rpc.mockResolvedValue({ data: { email: "person@example.test", telefone: "+5562999000000" }, error: null });
  const response = await handleAdmin(request(`ocorrencias/${id}/contato`), "contato", id);
  expect(response.status).toBe(200);
  expect(await response.json()).toHaveProperty("email", "person@example.test");
  expect(mock.exigirAdmin).toHaveBeenCalledWith("ler_contatos");
  expect(client.rpc).toHaveBeenCalledWith("admin_consultar_contato", { p_id: id });
});

it("nega acesso de Consulta ao endpoint de contato antes da RPC", async () => {
  mock.exigirAdmin.mockImplementationOnce(async capacidade => {
    if (!pode("consulta_dados", capacidade)) throw new mock.Falha(403, "permissao_insuficiente");
    return { supabase: client, token: "signed-user-token" };
  });
  const response = await handleAdmin(request(`ocorrencias/${id}/contato`), "contato", id);
  expect(response.status).toBe(403);
  expect(client.rpc).not.toHaveBeenCalled();
});

it.each([
  ["ocorrencias", "autor_user_id"],
  ["respostas", "contato"],
  ["historico_moderacao", "antes"],
])("consulta %s sem selecionar %s nem usar projeção abrangente", async (colecao, campoPrivado) => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json([]));
  vi.stubGlobal("fetch", fetchMock);
  const response = await handleAdmin(request(`dados?colecao=${colecao}`), "dados");
  expect(response.status).toBe(200);
  expect(mock.exigirAdmin).toHaveBeenCalledWith("ler_dados_brutos");
  const [url] = fetchMock.mock.calls[0];
  const colunas = new URL(url).searchParams.get("select")?.split(",");
  expect(colunas).not.toContain("*");
  expect(colunas).not.toContain(campoPrivado);
});

it("publishes a comment only from same-origin admin requests", async () => {
  client.rpc.mockResolvedValue({ data: 42, error: null });
  const response = await handleAdmin(request(`ocorrencias/${id}/comentarios`, "POST", { texto: "Retorno da equipe" }), "comentario", id);
  expect(response.status).toBe(200);
  expect(client.rpc).toHaveBeenCalledWith("admin_comentar_relato", { p_id: id, p_texto: "Retorno da equipe" });
  const crossOrigin = new Request(`https://app.example/api/admin/ocorrencias/${id}/comentarios`, {
    method: "POST", headers: { host: "app.example", origin: "https://attacker.example", "content-type": "application/json" },
    body: JSON.stringify({ texto: "comentário" }),
  });
  expect((await handleAdmin(crossOrigin, "comentario", id)).status).toBe(403);
});

it("removes with a private reason and denies all legacy admin actions", async () => {
  client.rpc.mockResolvedValue({ data: null, error: null });
  const response = await handleAdmin(request(`ocorrencias/${id}/remover-falso`, "POST", { motivo: "Conteúdo confirmado como falso." }), "remover-falso", id);
  expect(response.status).toBe(200);
  expect(mock.exigirAdmin).toHaveBeenCalledWith("remover_relato_falso");
  expect(client.rpc).toHaveBeenCalledWith("admin_remover_relato_falso", { p_id: id, p_motivo: "Conteúdo confirmado como falso." });
  const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
  for (const action of ["lote", "mesclar", "moderar", "situacao", "atualizacao", "denuncias", "respostas", "foto", "auditoria"]) {
    const req = request("legacy", action === "lote" || action === "moderar" ? "POST" : "GET", {});
    expect((await handleAdmin(req, action, id)).status).toBe(404);
  }
  expect(fetchMock).not.toHaveBeenCalled();
});

it("rejects invalid cursors and fails closed when the signed session is not authorized", async () => {
  const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
  expect((await handleAdmin(request("dados?cursor=malicioso"), "dados")).status).toBe(400);
  mock.exigirAdmin.mockRejectedValueOnce(new mock.Falha(428, "fator_admin_necessario"));
  const denied = await handleAdmin(request("fila"), "fila");
  expect(denied.status).toBe(428);
  expect(fetchMock).not.toHaveBeenCalled();
});
