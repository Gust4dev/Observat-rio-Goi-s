import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ exchange: vi.fn(), verifyOtp: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  criarClienteSupabaseServidor: async () => ({ auth: { exchangeCodeForSession: mock.exchange, verifyOtp: mock.verifyOtp } }),
}));

import { NextRequest } from "next/server";
import { GET } from "./route";

beforeEach(() => {
  mock.exchange.mockReset().mockResolvedValue({ error: null });
  mock.verifyOtp.mockReset().mockResolvedValue({ error: null });
});
afterEach(() => vi.restoreAllMocks());

it("redireciona a sessão de autenticação com cabeçalhos privados", async () => {
  const response = await GET(new NextRequest("https://app.example/auth/callback?code=code-sintetico&next=%2Fconta"));
  expect(response.headers.get("location")).toBe("https://app.example/conta");
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
});

it("não tenta trocar um OTP fora da lista permitida de tipos", async () => {
  const response = await GET(new NextRequest("https://app.example/auth/callback?token_hash=token&type=totp"));
  expect(response.status).toBe(307);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(mock.verifyOtp).not.toHaveBeenCalled();
});
