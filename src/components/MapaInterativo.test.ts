import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MapaInterativo, type BolhaMunicipal } from "./MapaInterativo";

const goiania = { slug: "goiania", nome: "Goiânia", total: 12, categoria: { slug: "saude", nome: "Saúde" }, esquerda: 40, topo: 60 };
const anapolis = { slug: "anapolis", nome: "Anápolis", total: 3, categoria: { slug: "iluminacao", nome: "Iluminação" }, esquerda: 45, topo: 55 };
const html = (bolhas: readonly BolhaMunicipal[]) => renderToStaticMarkup(createElement(MapaInterativo, { bolhas }));
const larguras = (markup: string) => [...markup.matchAll(/width:([\d.]+)%/g)].map(([, tamanho]) => Number(tamanho));

describe("MapaInterativo", () => {
  it("renderiza controles nomeados e recolhidos, sem texto temático no estado inicial", () => {
    const markup = html([goiania, anapolis]);
    expect(markup.match(/<button /g)).toHaveLength(2);
    expect(markup.match(/aria-expanded="false"/g)).toHaveLength(2);
    expect(markup).toContain('aria-label="Destaque em Goiânia"');
    expect(markup).not.toMatch(/Saúde|Iluminação|relatos sobre/);
  });

  it("dimensiona as áreas pela contagem exibida, com referência compartilhada", () => {
    const [maior, menor] = larguras(html([goiania, anapolis]));
    expect(maior).toBeCloseTo(menor * 2);
    const [a, b] = larguras(html([{ ...goiania, total: 4 }, anapolis]));
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(2);
  });

  it("mantém o tamanho para a mesma contagem quando o destaque vizinho muda", () => {
    const [antes] = larguras(html([goiania, anapolis]));
    const [depois] = larguras(html([goiania, { ...anapolis, total: 25 }]));
    expect(depois).toBe(antes);
  });
});
