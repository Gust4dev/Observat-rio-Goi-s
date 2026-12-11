import { afterEach, expect, it, vi } from "vitest";
import config from "./next.config";

afterEach(() => vi.unstubAllEnvs());

it("não libera origens de desafio de terceiros na política CSP", async () => {
  vi.stubEnv("NODE_ENV", "production");
  const regras = await config.headers?.();
  const base = regras?.find(regra => regra.source === "/:path*");
  const registro = regras?.find(regra => regra.source === "/registrar");
  const cspBase = base?.headers.find(header => header.key === "Content-Security-Policy")?.value ?? "";
  const cspRegistro = registro?.headers.find(header => header.key === "Content-Security-Policy")?.value ?? "";

  expect(cspBase).toContain("frame-src 'none'");
  expect(cspRegistro).toContain("img-src 'self' data: blob:");
  expect(cspRegistro).toContain("frame-src 'none'");
  expect(cspBase).not.toContain("cloudflare");
  expect(cspRegistro).not.toContain("cloudflare");
  expect(cspRegistro).not.toContain("unsafe-eval");
});
