import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ criarCliente: vi.fn() }));
vi.mock("@supabase/ssr", () => ({ createServerClient: mock.criarCliente }));

import { NextRequest } from "next/server";
import { proxy } from "./proxy";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  mock.criarCliente.mockImplementation((_url, _key, options) => ({
    auth: {
      getClaims: async () => {
        await options.cookies.setAll(
          [{ name: "sb-test-auth-token", value: "rotated", options: { httpOnly: true } }],
          { "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0", Expires: "0", Pragma: "no-cache" },
        );
      },
    },
  }));
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

it("marca respostas que renovam cookies como privadas e sem cache", async () => {
  const response = await proxy(new NextRequest("https://app.example/conta", {
    headers: { cookie: "sb-test-auth-token=expired" },
  }));
  expect(response.headers.get("cache-control")).toBe("private, no-cache, no-store, must-revalidate, max-age=0");
  expect(response.headers.get("expires")).toBe("0");
  expect(response.headers.get("pragma")).toBe("no-cache");
  expect(response.headers.get("set-cookie")).toContain("sb-test-auth-token=rotated");
});
