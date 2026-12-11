"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { AdminApiError, adminRequest } from "./admin-api";

export type EstadoSessaoAdmin = {
  user_id?: string;
  papel?: string;
  fator?: "totp" | "codigo" | null;
  autorizado: boolean;
  desafio_pendente?: boolean;
  bloqueado_ate?: string | null;
};

type InscricaoTotp = { fator_id: string; secret?: string; qr_code?: string };

export function FatorAdmin({ sessao, aoConfirmar }: { sessao: EstadoSessaoAdmin; aoConfirmar: () => Promise<void> }) {
  const [codigoInicial, setCodigoInicial] = useState("");
  const [inscricao, setInscricao] = useState<InscricaoTotp | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const fator = sessao.fator ?? (inscricao ? "totp" : null);

  async function operacao(agir: () => Promise<void>) {
    setOcupado(true);
    setErro("");
    try { await agir(); }
    catch (falha) {
      setErro(falha instanceof AdminApiError && falha.codigo === "fator_invalido"
        ? "Não foi possível confirmar o código informado."
        : falha instanceof Error ? falha.message : "Não foi possível verificar o fator.");
    }
    finally { setOcupado(false); }
  }

  function verificar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formulario = event.currentTarget;
    const codigo = String(new FormData(formulario).get("codigo") ?? "").trim();
    if (!codigo) return;
    void operacao(async () => {
      const resultado = await adminRequest<{ ok: boolean }>("/api/admin/fator", {
        acao: fator === "totp" ? "verificar_totp" : "verificar_codigo",
        codigo,
        ...(inscricao ? { fator_id: inscricao.fator_id } : {}),
      });
      if (!resultado?.ok) throw new Error("Não foi possível confirmar o código informado.");
      formulario.reset();
      setInscricao(null);
      await aoConfirmar();
    });
  }

  return <section className="max-w-lg space-y-4 rounded-cartao border border-borda p-5">
    <h2>{sessao.desafio_pendente ? "Confirme seu acesso novamente" : "Segundo fator administrativo"}</h2>
    {erro && <p role="alert">{erro}</p>}
    {codigoInicial ? <>
      <p>Guarde este código em local seguro. Ele é mostrado uma única vez. Se perder o código, solicite a emissão de outro a uma conta Dev.</p>
      <p><code className="break-all select-all">{codigoInicial}</code></p>
      <button type="button" disabled={ocupado} className="min-h-12 rounded-controle bg-acao px-4 text-sobre-acao" onClick={() => void operacao(async () => {
        setCodigoInicial("");
        await aoConfirmar();
      })}>Guardei o código</button>
    </> : fator ? <>
      {inscricao?.secret && <div className="space-y-2">
        <p>Configure o aplicativo autenticador e informe o código de seis dígitos que ele gerar.</p>
        {inscricao.qr_code?.startsWith("data:image/svg+xml") && <Image src={inscricao.qr_code} alt="QR de configuração do autenticador" unoptimized width={192} height={192} />}
        <p>Chave de configuração manual <code className="mt-2 block break-all select-all">{inscricao.secret}</code></p>
      </div>}
      <form onSubmit={verificar} className="space-y-3">
        <label className="block">{fator === "totp" ? "Código do aplicativo autenticador" : "Código persistente"}
          <input name="codigo" type={fator === "totp" ? "text" : "password"} inputMode={fator === "totp" ? "numeric" : undefined}
            autoComplete={fator === "totp" ? "one-time-code" : "off"} required pattern={fator === "totp" ? "[0-9]{6}" : "[0-9a-f]{32}"}
            maxLength={fator === "totp" ? 6 : 32} className="mt-2 block min-h-12 w-full rounded-controle border border-borda px-3" />
        </label>
        <button disabled={ocupado} className="min-h-12 rounded-controle bg-acao px-4 text-sobre-acao">{ocupado ? "Verificando…" : "Confirmar código"}</button>
      </form>
    </> : <>
      <p>Escolha um aplicativo autenticador (TOTP) ou um código persistente para proteger as operações administrativas.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={ocupado} className="min-h-12 rounded-controle border border-borda px-4" onClick={() => void operacao(async () => {
          const resultado = await adminRequest<InscricaoTotp>("/api/admin/fator", { acao: "iniciar_totp" });
          if (!resultado?.fator_id) throw new Error("Não foi possível iniciar a configuração do autenticador.");
          setInscricao(resultado);
        })}>Configurar autenticador</button>
        <button type="button" disabled={ocupado} className="min-h-12 rounded-controle border border-borda px-4" onClick={() => void operacao(async () => {
          const resultado = await adminRequest<{ codigo: string }>("/api/admin/fator", { acao: "ativar_codigo" });
          if (!resultado?.codigo) throw new Error("Não foi possível obter o código persistente.");
          setCodigoInicial(resultado.codigo);
        })}>Criar código persistente</button>
      </div>
    </>}
  </section>;
}
