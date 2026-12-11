import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mock = vi.hoisted(() => ({ verifyOtp: vi.fn(), exchange: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  criarClienteSupabaseServidor: async () => ({ auth: { verifyOtp: mock.verifyOtp, exchangeCodeForSession: mock.exchange } }),
}));

import { GET } from "./route";

afterEach(() => { mock.verifyOtp.mockReset(); mock.exchange.mockReset(); });

it("verifies the signup callback and asks for a password login while preserving the destination", async () => {
  mock.exchange.mockResolvedValue({ error: null });
  const request = new NextRequest("https://app.example/auth/confirmar-cadastro?code=pkce&next=%2Fregistrar%3Fmunicipio%3Dgoiania");

  const response = await GET(request);

  expect(mock.exchange).toHaveBeenCalledWith("pkce");
  const location = new URL(response.headers.get("location")!);
  expect(location.origin + location.pathname).toBe("https://app.example/entrar");
  expect(location.searchParams.get("email_confirmado")).toBe("1");
  expect(location.searchParams.get("next")).toBe("/registrar?municipio=goiania");
});

it("verifies token hashes as signup only, ignoring a caller-supplied invite or recovery type", async () => {
  mock.verifyOtp.mockResolvedValue({ error: null });
  const request = new NextRequest("https://app.example/auth/confirmar-cadastro?token_hash=opaque&type=recovery&next=%2Fregistrar%3Fmunicipio%3Dgoiania");

  const response = await GET(request);

  expect(mock.verifyOtp).toHaveBeenCalledWith({ token_hash: "opaque", type: "signup" });
  const location = new URL(response.headers.get("location")!);
  expect(location.pathname).toBe("/entrar");
  expect(location.searchParams.get("email_confirmado")).toBe("1");
  expect(location.searchParams.get("next")).toBe("/registrar?municipio=goiania");
});

it("does not claim confirmation when Auth rejects or callback credentials are ambiguous", async () => {
  mock.verifyOtp.mockResolvedValue({ error: new Error("expired") });
  const failed = await GET(new NextRequest("https://app.example/auth/confirmar-cadastro?token_hash=expired&type=signup&next=%2Fregistrar"));
  const failedLocation = new URL(failed.headers.get("location")!);
  expect(failedLocation.pathname).toBe("/entrar");
  expect(failedLocation.searchParams.get("confirmacao")).toBe("indisponivel");
  expect(failedLocation.searchParams.get("email_confirmado")).toBeNull();

  mock.verifyOtp.mockClear();
  mock.exchange.mockClear();
  const ambiguous = await GET(new NextRequest("https://app.example/auth/confirmar-cadastro?code=pkce&token_hash=opaque&type=signup"));
  expect(mock.verifyOtp).not.toHaveBeenCalled();
  expect(mock.exchange).not.toHaveBeenCalled();
  expect(new URL(ambiguous.headers.get("location")!).searchParams.get("confirmacao")).toBe("indisponivel");

  const ausente = await GET(new NextRequest("https://app.example/auth/confirmar-cadastro?next=%2Fregistrar"));
  expect(new URL(ausente.headers.get("location")!).searchParams.get("confirmacao")).toBe("indisponivel");
});

it("rejects unsafe return destinations after successful verification", async () => {
  mock.exchange.mockResolvedValue({ error: null });
  const response = await GET(new NextRequest("https://app.example/auth/confirmar-cadastro?code=pkce&next=%2F%2Fattacker.example"));
  const location = new URL(response.headers.get("location")!);
  expect(location.pathname).toBe("/entrar");
  expect(location.searchParams.get("next")).toBeNull();
  expect(location.searchParams.get("email_confirmado")).toBe("1");
});
