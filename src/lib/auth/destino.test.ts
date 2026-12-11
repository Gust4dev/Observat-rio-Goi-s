import { describe, expect, it } from "vitest";
import { callbackCadastroSenha, destinoLocalAuth } from "./destino";

describe("retorno depois do login", () => {
  it("preserva a página administrativa ou o município que iniciou o fluxo", () => {
    expect(destinoLocalAuth("/admin")).toBe("/admin");
    expect(destinoLocalAuth("/registrar?municipio=goiania")).toBe("/registrar?municipio=goiania");
  });

  it.each(["//externo.example", "/\\externo.example", "https://externo.example", "/\texterno", null])(
    "rejeita um retorno inseguro %s",
    entrada => expect(destinoLocalAuth(entrada)).toBe("/registrar"),
  );
});

describe("callback de confirmação por senha", () => {
  it("usa uma rota dedicada e preserva apenas um destino local", () => {
    expect(callbackCadastroSenha("https://app.example", "/registrar?municipio=goiania"))
      .toBe("https://app.example/auth/confirmar-cadastro?next=%2Fregistrar%3Fmunicipio%3Dgoiania");
    expect(callbackCadastroSenha("https://app.example", "//externo.example"))
      .toBe("https://app.example/auth/confirmar-cadastro?next=%2Fregistrar");
  });
});
