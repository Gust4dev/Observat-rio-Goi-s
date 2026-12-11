import {expect,it} from "vitest";
import {caminhoImagem,caminhoImagemValido} from "./caminho-imagem.mjs";
it("valida o mesmo formato imutável com UUID e aceita o prefixo legado",()=>{
 const caminho=caminhoImagem("a".repeat(64),1,"b".repeat(64));expect(caminhoImagemValido(caminho)).toBe(true);
 for(const ruim of ["../foto.jpg", caminho+"?x",caminho.replace("/1/","/4/"),caminho.replace(".jpg",".png")])expect(caminhoImagemValido(ruim)).toBe(false);
 expect(caminhoImagemValido(caminhoImagem("7419b75e-86a9-4e4a-8a1a-9fb13f701a1e", 1, "b".repeat(64)))).toBe(true);
});
