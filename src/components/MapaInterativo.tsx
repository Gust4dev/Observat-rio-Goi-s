"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import type { DestaqueSemana } from "@/lib/dados/semana";

export type BolhaMunicipal = DestaqueSemana & { esquerda: number; topo: number };

const DIAMETRO_MINIMO = 2.4;
const DIAMETRO_MAXIMO = 7.6;
const TOTAL_REFERENCIA = 30;

export function MapaInterativo({ bolhas, children }: { bolhas: readonly BolhaMunicipal[]; children?: ReactNode }) {
  const [mouse, definirMouse] = useState<string>();
  const [foco, definirFoco] = useState<string>();
  const [selecionada, definirSelecionada] = useState<string>();
  const detalheId = useId();
  const ativa = bolhas.find((bolha) => bolha.slug === (foco ?? mouse ?? selecionada));

  useEffect(() => {
    if (!ativa) return;
    function fechar(evento: KeyboardEvent) {
      if (evento.key !== "Escape") return;
      definirFoco(undefined);
      definirMouse(undefined);
      definirSelecionada(undefined);
    }
    document.addEventListener("keydown", fechar);
    return () => document.removeEventListener("keydown", fechar);
  }, [ativa]);

  return <div className="w-full max-w-[510px]">
    <div className="relative">
      {children}
      {bolhas.map((bolha) => {
        const diametro = Math.max(DIAMETRO_MINIMO, DIAMETRO_MAXIMO * Math.sqrt(Math.min(bolha.total / TOTAL_REFERENCIA, 1)));
        return <button
          key={bolha.slug}
          type="button"
          aria-label={`Destaque em ${bolha.nome}`}
          aria-expanded={ativa?.slug === bolha.slug}
          aria-describedby={ativa?.slug === bolha.slug ? detalheId : undefined}
          style={{ left: `${bolha.esquerda}%`, top: `${bolha.topo}%`, width: `${diametro}%` }}
          className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border border-destaque bg-destaque/55 p-0 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-territorio"
          onPointerEnter={(evento) => { if (evento.pointerType === "mouse") definirMouse(bolha.slug); }}
          onPointerLeave={() => definirMouse((anterior) => anterior === bolha.slug ? undefined : anterior)}
          onFocus={(evento) => { if (evento.currentTarget.matches(":focus-visible")) definirFoco(bolha.slug); }}
          onBlur={() => definirFoco((anterior) => anterior === bolha.slug ? undefined : anterior)}
          onClick={(evento) => {
            if (evento.detail > 0) definirFoco(undefined);
            if (selecionada === bolha.slug) {
              definirSelecionada(undefined);
              definirFoco(undefined);
              definirMouse(undefined);
            } else {
              definirSelecionada(bolha.slug);
            }
          }}
        />;
      })}
    </div>
    <div id={detalheId} role="status" aria-atomic="true">
      {ativa && <p className="rounded-lg border border-borda-suave bg-superficie px-3 py-2 text-sm font-semibold">
        {ativa.total.toLocaleString("pt-BR")} relatos sobre {ativa.categoria.nome} em {ativa.nome} · últimos 7 dias
      </p>}
    </div>
  </div>;
}
