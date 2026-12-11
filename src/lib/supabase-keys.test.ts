import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveSupabaseKeys, supabaseApiHeaders } from "./supabase-keys.mjs";

describe("configuração pública do Supabase", () => {
  it("usa somente a chave publicável", () => {
    expect(resolveSupabaseKeys({
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: " sb_publishable_public ",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "legacy-public",
      SUPABASE_SECRET_KEY: "secret",
      SUPABASE_SERVICE_ROLE_KEY: "service-role",
    })).toEqual({ publicKey: "sb_publishable_public" });
    expect(resolveSupabaseKeys({ NEXT_PUBLIC_SUPABASE_ANON_KEY: "legacy-public" })).toEqual({ publicKey: "" });
  });

  it("faz chamadas anônimas sem bearer de usuário", () => {
    expect(supabaseApiHeaders("sb_publishable_public")).toEqual({ apikey: "sb_publishable_public" });
  });

  it("não mantém configuração de login, CAPTCHA ou chave administrativa", async () => {
    const root = join(process.cwd(), "src");
    const pending = [root];
    while (pending.length) {
      const dir = pending.pop()!;
      for (const entry of await (await import("node:fs/promises")).readdir(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) pending.push(path);
        else if (/\.(?:ts|tsx|js|jsx|mjs)$/.test(entry.name) && !entry.name.endsWith(".test.ts")) {
          const source = await readFile(path, "utf8");
          expect(source, path).not.toMatch(/SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY|NEXT_PUBLIC_SUPABASE_ANON_KEY/);
          expect(source, path).not.toMatch(/TURNSTILE_SECRET|verificarTurnstile|loginAdminSchema/);
        }
      }
    }
    expect(await readFile(join(process.cwd(), ".env.example"), "utf8")).toBe([
      "# Configuração mínima do site aberto.",
      "NEXT_PUBLIC_SITE_URL=",
      "NEXT_PUBLIC_SUPABASE_URL=",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=",
      "",
    ].join("\n"));
  });
});
