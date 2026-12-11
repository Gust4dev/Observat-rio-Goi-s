"use client";

import { pode } from "@/lib/seguranca/permissoes";

type Props = {
  papel: unknown;
  moderacao: string;
  ocupado: boolean;
  metodosConta?: readonly string[];
  comentar: (texto: string) => Promise<void>;
  remover: (motivo: string) => Promise<void>;
  consultarContato: () => Promise<void>;
};

export function AcoesRelatoAdmin({ papel, moderacao, ocupado, metodosConta, comentar, remover, consultarContato }: Props) {
  const publicado = moderacao === "publicado";
  const metodosRotulados = metodosConta?.map(metodo => metodo === "email" ? "E-mail e senha" : metodo === "google" ? "Google" : "Outro método");
  return <div className="space-y-5">
    {pode(papel, "ler_contatos") && <button disabled={ocupado} type="button" onClick={() => void consultarContato()} className="min-h-12 rounded-controle border border-borda px-4">
      Consultar contato privado
    </button>}
    {metodosConta !== undefined && <p>Métodos vinculados à conta: {metodosRotulados?.length ? [...new Set(metodosRotulados)].join(", ") : "não identificados"}</p>}
    {publicado && pode(papel, "comentar_relato") && <form className="space-y-3" onSubmit={event => {
      event.preventDefault();
      const formulario = event.currentTarget;
      const texto = String(new FormData(formulario).get("texto") ?? "").trim();
      if (texto) void comentar(texto).then(() => formulario.reset(), () => {});
    }}>
      <label className="block">Comentário público<textarea className="mt-2 block w-full rounded-controle border border-borda p-3" name="texto" required maxLength={4000} /></label>
      <button disabled={ocupado} className="min-h-12 rounded-controle bg-acao px-4 text-sobre-acao">Publicar comentário</button>
    </form>}
    {publicado && pode(papel, "remover_relato_falso") && <form className="space-y-3 border-t border-borda pt-5" onSubmit={event => {
      event.preventDefault();
      const motivo = String(new FormData(event.currentTarget).get("motivo") ?? "").trim();
      if (motivo) void remover(motivo).catch(() => {});
    }}>
      <label className="block">Motivo privado da remoção<textarea aria-describedby="efeito-remocao" className="mt-2 block w-full rounded-controle border border-borda p-3" name="motivo" required maxLength={1000} /></label>
      <p id="efeito-remocao" className="text-sm text-texto-suave">O relato e seus comentários saem da listagem pública. O motivo fica disponível de forma privada para o autor.</p>
      <button disabled={ocupado} className="min-h-12 rounded-controle border border-borda px-4">Marcar como falso e remover</button>
    </form>}
  </div>;
}
