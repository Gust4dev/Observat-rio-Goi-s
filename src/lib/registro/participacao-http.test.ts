import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as denunciar } from "../../app/api/denunciar/route";
import { POST as responder } from "../../app/api/resposta/route";
import { POST as afeta } from "../../app/api/afeta/route";
const cache = vi.hoisted(() => ({ revalidateTag: vi.fn() }));
vi.mock("next/cache", () => cache);
const id = "7419b75e-86a9-4e4a-8a1a-9fb13f701a1e";
let calls: { url: string; body: Record<string, unknown> }[];
function request(body: unknown) { return new Request("https://app.test/api/action", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); }
beforeEach(() => {
  calls = []; vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example"); vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input); const body = init?.body ? JSON.parse(String(init.body)) : {}; calls.push({ url, body });
    if (["registrar_denuncia", "registrar_resposta", "registrar_confirmacao"].some(name => url.endsWith(name))) return Response.json(true);
    throw new Error(`Unexpected request ${url}`);
  });
  vi.spyOn(console, "error").mockImplementation(() => {}); vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe("participação pública sem barreiras de acesso", () => {
  it("recebe denúncia e resposta sem captcha, flag, IP ou limite", async () => {
    expect((await denunciar(request({ ocorrencia_id: id, motivo: "spam" }))).status).toBe(202);
    expect((await responder(request({ ocorrencia_id: id, vinculo: "Órgão", contato: "orgao@example.org", texto: "Esta resposta fictícia tem tamanho suficiente." }))).status).toBe(202);
    expect(calls.map(call => call.url.split("/").at(-1))).toEqual(["registrar_denuncia", "registrar_resposta"]);
    expect(calls.every(call => !("p_chave" in call.body))).toBe(true);
  });
  it("aceita confirmação pública", async () => {
    const response = await afeta(request({ ocorrencia_id: id }));
    expect(response.status).toBe(202); expect((await response.json()).confirmacao).toBe("Confirmação recebida.");
    expect(calls[0].url.endsWith("registrar_confirmacao")).toBe(true);
  });
  it("continua rejeitando conteúdo estruturalmente inválido", async () => {
    expect((await denunciar(request({ ocorrencia_id: "id", motivo: "x" }))).status).toBe(422);
    expect(calls).toHaveLength(0);
  });
});
