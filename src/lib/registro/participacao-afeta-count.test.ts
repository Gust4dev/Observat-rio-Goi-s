import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/afeta/route";

const { revalidateTag } = vi.hoisted(() => ({ revalidateTag: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag }));

const id = "7419b75e-86a9-4e4a-8a1a-9fb13f701a1e";
const confirmacao = "Confirmação recebida.";
const consulta = vi.fn();
const confirmar = vi.fn();

function enviar() {
  return POST(new Request("https://localhost/api/afeta", {
    method: "POST",
    headers: { origin: "https://localhost", "content-type": "application/json" },
    body: JSON.stringify({ ocorrencia_id: id }),
  }));
}

beforeEach(() => {
  revalidateTag.mockReset();
  consulta.mockReset().mockImplementation(() => Response.json([{ confirmacoes_total: 7 }]));
  confirmar.mockReset().mockImplementation(() => Response.json(true));
  for (const [nome, valor] of Object.entries({
    NEXT_PUBLIC_SUPABASE_URL: "https://db.example",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  })) vi.stubEnv(nome, valor);
  vi.stubGlobal("fetch", async (entrada: string | URL, init?: RequestInit) => {
    const url = new URL(entrada);
    switch (url.pathname) {
      case "/rest/v1/rpc/registrar_confirmacao": return confirmar();
      case "/rest/v1/v_ocorrencias_publicas": return consulta(url, init);
      default: throw new Error("Recurso inesperado");
    }
  });
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("devolve o mesmo 202 ao inserir ou repetir sem consultar a view pública", async () => {
  confirmar.mockImplementationOnce(() => Response.json(true)).mockImplementationOnce(() => Response.json(false));

  const primeiro = await enviar();
  const retry = await enviar();
  expect(primeiro.status).toBe(202);
  expect(await primeiro.json()).toEqual({ confirmacao, nova_confirmacao: true });
  expect(retry.status).toBe(202);
  expect(await retry.json()).toEqual({ confirmacao, nova_confirmacao: false });
  expect(revalidateTag).toHaveBeenCalledExactlyOnceWith(`problema:${id}`, { expire: 0 });
  expect(consulta).not.toHaveBeenCalled();
});

it("preserva o cache quando o Supabase rejeita a confirmação", async () => {
  confirmar.mockImplementationOnce(() => Response.json({ code: "22023" }, { status: 400 }));
  expect((await enviar()).status).toBe(409);
  expect(revalidateTag).not.toHaveBeenCalled();
  expect(consulta).not.toHaveBeenCalled();
});
