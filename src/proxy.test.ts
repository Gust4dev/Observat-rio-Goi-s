import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

afterEach(() => vi.unstubAllEnvs());

it.each(["preview", "production", undefined])("permite navegação anônima em %s", async ambiente => {
  vi.stubEnv("VERCEL_ENV", ambiente);
  for (const caminho of ["/", "/admin", "/api/admin/fila"]) {
    const resposta = await proxy(new NextRequest("https://app.example" + caminho));
    expect(resposta.headers.get("x-middleware-next")).toBe("1");
    expect(resposta.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(resposta.headers.get("www-authenticate")).toBeNull();
    expect(resposta.headers.get("access-control-allow-origin")).toBeNull();
  }
});

it("não autoriza origens externas nas requisições administrativas", async () => {
  const resposta = await proxy(new NextRequest("https://app.example/api/admin/imagem", {
    method: "OPTIONS",
    headers: { Origin: "https://outro.example", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" },
  }));
  expect(resposta.status).toBe(200);
  expect(resposta.headers.get("access-control-allow-origin")).toBeNull();
  expect(resposta.headers.get("access-control-allow-methods")).toBeNull();
  expect(resposta.headers.get("access-control-allow-headers")).toBeNull();
  expect(resposta.headers.get("access-control-allow-credentials")).toBeNull();
});
