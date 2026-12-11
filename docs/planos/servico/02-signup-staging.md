# Plano 02 — Fechar signup do Auth no staging

**Estado atual:** **PASSOU** — um operador autorizado informou que desativou “Allow new users to sign up” no staging `hvekgzxuciyewtybwads`; o GET independente de 2026-10-30 14:53:26 BRT retornou `disable_signup=true`. Acesso ao Dashboard não foi feito nesta retomada. Evidência no [índice](README.md#registro-de-execucao--plano-02).

> **Para quem executar:** concluir somente esta configuração e sua verificação. Não fazer commit nem seguir para rotação de chave.

**Objetivo:** desligar cadastro público de usuários no projeto Supabase de staging e registrar evidência da configuração.

**Arquitetura:** alterar a configuração existente no Dashboard do único projeto staging identificado; confirmar o estado usando uma consulta GET independente. Nenhuma conta é criada.

**Stack:** Supabase Auth Dashboard e endpoint de leitura `/auth/v1/settings`.

**Spec:** [roteiro de homologação do serviço](README.md), [privacidade e segurança](../../privacidade-e-seguranca.md).

## Restrições globais

- Alvo único: `hvekgzxuciyewtybwads`; não alterar produção.
- Não criar conta, disparar signup, enviar convite ou alterar chaves neste plano.
- Se a ref ou autorização não puder ser confirmada, parar sem salvar configuração.
- Não registrar chaves, tokens, e-mails, senha ou outros dados pessoais.

**Pré-condições:** operador autorizado com acesso ao Dashboard Supabase; confirmar que o project ref é exatamente `hvekgzxuciyewtybwads`; confirmar que o fluxo administrativo esperado usa convites/provisionamento de admin e não depende de signup público.

## Task 1: Desabilitar novos cadastros no staging

**Arquivo atualizado:** `docs/planos/servico/README.md`.

**Interface produzida:** Auth retorna `disable_signup=true` para o projeto staging; login existente não é testado neste plano.

**Aceite:** leitura posterior mostra `disable_signup=true` no projeto staging exato. Se já estiver `true` na leitura inicial, registrar a configuração existente e não salvar uma mudança; nenhuma chamada POST de signup será feita.

- [x] Registrar a leitura inicial de `GET /auth/v1/settings`: `disable_signup=false` em 2026-10-30 14:38:06 BRT, no ref staging `hvekgzxuciyewtybwads`. Nenhuma chave ou configuração adicional foi impressa.
- [x] Confirmar o alvo pelo ref do endpoint. A primeira tentativa de acesso do Codex ao Dashboard redirecionou para login; a execução foi retomada após o responsável confirmar a ação de operador institucional autorizado.
- [x] Operador autorizado informou que desabilitou “Allow new users to sign up” no Dashboard do projeto staging confirmado. O Codex não abriu o Dashboard nesta retomada.
- [x] Fazer somente `GET /auth/v1/settings` após a ação informada: HTTP 200 e `disable_signup=true` às 14:53:26 BRT.
- [x] Atualizar o [roteiro de homologação](README.md) com ambiente, horário, antes/depois e função do operador, sem dados pessoais.

**Registro da etapa bloqueada — 2026-10-30, 14:38 BRT:** naquela retomada, o GET HTTP 200 mostrou `disable_signup=false` e o Dashboard estava na tela de login; nenhuma configuração foi salva pelo Codex. A dependência foi resolvida posteriormente pelo operador autorizado, conforme registro abaixo.

**Conclusão — 2026-10-30, 14:53 BRT:** antes, último GET conhecido às 14:38:06 BRT: `disable_signup=false`. O operador autorizado informou ter desabilitado “Allow new users to sign up” no Dashboard. Depois, o único GET desta retomada retornou HTTP 200 e `disable_signup=true` às 14:53:26 BRT. Resultado **PASSOU**. Operador: função institucional autorizada, informada pelo responsável; sem nome ou dado pessoal. Nenhuma chamada POST de signup foi feita; login existente não foi testado.

## Critérios de encerramento

- **PASSOU:** a leitura mostra `disable_signup=true` no projeto staging exato. Se a leitura inicial já mostrar `true`, basta registrar a evidência; se mostrar `false`, o Dashboard é alterado e uma segunda leitura confirma `true`. Nenhuma chamada POST de signup é feita.
- **FALHOU:** a alteração foi salva mas a leitura posterior segue `false`, ou houve divergência de projeto; registrar fato e parar, sem repetir a alteração em outro ambiente.
- **NÃO VERIFICADO:** falta autorização ou acesso ao Dashboard; manter como dependência externa. Isso não bloqueia os planos de código sem dependência de Auth.

## Reversão

Não reabilitar cadastro como rollback automático. Reversão exige decisão explícita do responsável pelo produto e uma nova confirmação do projeto de destino.
