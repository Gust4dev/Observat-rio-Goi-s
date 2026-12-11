---
status: in-progress
route: oneshot
baseline_commit: 84b1e4494b5d3f2f700bec2966cc2f4e546ef313
context:
  - AGENTS.md
  - docs/api-contratos.md
  - src/lib/contratos/index.ts
  - docs/design.md
  - docs/planos/servico/03-adocao-chaves-staging.md
  - docs/planos/servico/04-seguranca-ponta-a-ponta.md
---

# Plano 05 — MVP textual operacional

> Execução no checkout atual em `main`. Este plano autoriza apenas as páginas/componentes novos descritos abaixo, este documento, o Plano 03, o índice de homologação e configuração/deploy Vercel **Preview** ligado exclusivamente ao Supabase staging `hvekgzxuciyewtybwads`. Production, migrations, APIs, `src/lib/admin/**`, `src/lib/registro/**`, `db/**` e `scripts/**` ficam fora das alterações deste plano.
>
> **Estado atual (2026-11-11): GO para executar o fechamento Preview conforme [Plano 13](13-fechamento-go-mvp.md); GO do produto ainda não comprovado.** Os registros abaixo de 09/11 são snapshots históricos, quando o gate Plan04 ainda não estava liberado.

## Goal

Entregar e comprovar um MVP textual operável no Preview: cidadão cria relato fictício sem foto, recebe protocolo e link privado, acompanha o relato; administrador entra com TOTP e sessão AAL2, localiza e modera/atualiza o relato, revisa participação, consulta auditoria e administra equipe conforme papel; a página pública reflete a mudança. Limpar os recursos criados, mantendo somente o resíduo append-only de auditoria previsto.

## Estado inicial e evidências lidas

- `AGENTS.md` determina checkout `main`, preservação dos diffs/staged, Preview/staging separado de Production e uso da documentação Next instalada. Não havia conteúdo staged no início; havia diffs concorrentes e não foram atribuídos a este trabalho.
- No snapshot inicial de 09/11, o roteiro/Plano 03 tinha registros divergentes sobre variáveis Preview e o Plano 04 ainda não tinha comprovado migrations/grants.
- No snapshot inicial de 09/11, `STAGING_SCHEMA_READY=YES` não estava definido; esse estado mudou depois. O Plano 04 agora declara o marcador e evidencia schema/grants e `[E2E-SEC]` aprovados. O fechamento Preview segue o Plano 13 e não repete consultas ao banco já cobertas.
- `docs/api-contratos.md` e `src/lib/contratos/index.ts` descrevem rotas públicas e admin, validação, status e paginação. Os handlers admin já aplicam MFA/AAL2, papel ativo, CSRF/Origin, rate limit, auditoria, `no-store` e chamadas Supabase server-side. Não criar autorização ou canal Supabase paralelo no navegador.
- Na investigação inicial de 09/11, `src/app/admin/**` ainda não existia; agora `/admin` e os componentes novos estão implementados. O fluxo cidadão em `/registrar`/`/acompanhar` usa texto e omite fotos por padrão; falhas do catálogo são apresentadas como indisponibilidade.
- O script `scripts/e2e-admin-staging.mjs` foi atualizado pelo dono do backend e o Plano 04 documenta execução sem fotos, SMTP suprimido e limpeza. Ele comprova `[E2E-SEC]`, não substitui a jornada pela UI `[E2E-MVP]` deste fechamento.
- Não alterar `HomeConteudo` nem `MapaGoias` salvo se a inspeção dirigida demonstrar que uma falha de leitura é apresentada como lista vazia. Se for necessário corrigir esse caso diretamente, limitar o diff ao estado de erro e preservar as alterações concorrentes.

## Nota curta do debate do time

Debate conduzido em seis lentes ou mais (produto, UX, arquitetura, segurança, adversário, casos de borda e verificação de alegações). A configuração local do Party Mode não tinha o grupo `mercury-team`; usou-se a roster instalada com vozes adicionais pertinentes. Decisão: cliente chama somente `/api/**` same-origin e servidor/banco continuam autoridades de sessão, papel e mutação; UI textual cobre o inventário pedido, com erros distintos de vazio; fotos seguem desligadas. Foram rejeitados acesso direto a Supabase (contornaria handlers/AAL2 e pode expor superfície privada), uso do E2E existente (liga fotos) e declarar Preview pronto a partir de GETs sem linhas. Os ataques destacaram que Plano 04 não comprova grants/migrations efetivos, sessão pode expirar durante uma ação e erros 503 não podem virar “zero relatos”. Risco aberto: prontidão do schema e conta administrativa AAL2 dependem da operação de staging; essa dissidência impede deploy/jornada até o marcador, sem impedir UI/local.

## Arquitetura e escopo

1. Páginas App Router server-rendered pequenas e componentes interativos client-side para login/MFA e console administrativo.
2. O cliente usa apenas rotas `/api/admin/**` e rotas públicas documentadas. Writes com cookie enviam `X-Observatorio-CSRF: 1`; Origin é same-origin. Tokens, contato e chave Supabase não são lidos do DOM, localStorage, query string ou logs.
3. O login verifica `/session` após MFA; antes de AAL2 a UI declara “Acesso administrativo ainda não confirmado (AAL2)” e não abre o console. O servidor e o banco revalidam toda autorização; apresentação de controles por papel não substitui nem amplia autorização.
4. Console textual: fila e detalhe; aprovar, reter, remover e restaurar com motivos/códigos obrigatórios pelo contrato; situação e atualização pública; revisão de denúncias/respostas; auditoria para gestor+; gestão de equipe para superadmin. Erros `401`, `403`, `409`, `429` e `503` têm feedback específico/seguro e não são tratados como sucesso.
5. Cidadão mantém registro sem conta/contato e acompanhamento por link privado. Conteúdo não publicado não aparece publicamente. Nenhum fluxo/foto é habilitado.

## Arquivos próprios

- Criar `src/app/admin/page.tsx` e componentes estritamente necessários em `src/components/admin/`.
- Criar/ajustar somente testes direcionados desses arquivos, se a validação os exigir; não adicionar suite ampla nesta tarefa.
- Criar este documento.
- Atualizar `docs/planos/servico/03-adocao-chaves-staging.md` e `docs/planos/servico/README.md` com evidência do estado presente, incluindo bloqueios sem valores secretos.
- Configurar Vercel Preview somente após comparar o estado atual e confirmar o projeto/equipe certos.

## Dependências do Agente 2 / fora de propriedade

- Não editar backend, schema, migrations, contratos, helpers de admin/registro, scripts ou Plano 04.
- A prontidão de staging deve ser registrada pelo responsável do schema no Plano 04 com o marcador literal `STAGING_SCHEMA_READY=YES`. Antes disso, só trabalho local/read-only e configuração Preview autorizada que não grave no banco.
- Para a jornada: URL e chaves de staging em Preview; proteção Basic do Preview; AAL2 de conta administrativa autorizada; Turnstile de teste sintético controlado sem email real; migrations/views/grants prontos; fixture com prefixo `[E2E-MVP]` e plano de limpeza por token privado.
- Se um endpoint contratado falhar ou divergir, documentar rota/status/efeito observado no Plano 05 e continuar as partes independentes; correção de API é do Agente 2.

## Sequência de execução

1. Registrar snapshot dos nomes e escopos das variáveis no projeto Vercel correto e confirmar autenticação/escopo de staging pela CLI. Comparar com Plano 03; nunca imprimir valores. Configurar somente `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY` no escopo Preview quando necessário. Listar novamente e confirmar que Production não mudou.
2. Implementar a UI administrativa de login, desafio/verificação TOTP, sessão AAL2, fila/detalhe, moderação, situação/atualização, denúncias, respostas, auditoria e equipe por papel, usando contratos atuais.
3. Examinar os estados públicos de sucesso, vazio e indisponibilidade; corrigir apenas uma falha demonstrável que viole a distinção vazio/erro. Manter fotos desligadas e preservar os fluxos cidadão existentes.
4. Rodar validações direcionadas dos novos arquivos e uma única verificação integrada no fim. Sem deployment nem gravação enquanto o marcador do Plano 04 estiver ausente.
5. Quando o marcador existir: revisar diff e arquivos de deploy; conferir projeto `mercurygestoria-9113s-projects/observatorio-go`, `--target=preview`, escopos, Basic Auth, variáveis e ausência de segredos no bundle/artefatos. Publicar via CLI sem `--prod` e confirmar deployment URL/ID.
6. Fazer uma única jornada controlada sem fotos e sem envio de email real: criar fixture `[E2E-MVP]`, guardar protocolo/token só no processo seguro, acompanhar, autenticar e confirmar AAL2, aprovar/atualizar, verificar leitura pública e auditoria, excluir pelo token, confirmar anonimização/limpeza e encerrar sessão. Não apagar auditoria append-only. Não executar scripts de escrita que habilitem fotos.
7. Registrar evidências observáveis e limites no Plano 03 e no índice. Se gate externo continuar ausente, registrar deployment/jornada como não executados e manter estado parcial; não declarar o Goal completo.

## Critérios de aceite

- [ ] Preview publicado no projeto correto, protegido por Basic Auth, com Supabase staging apenas.
- [ ] `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY` comprovadas pelo nome/escopo em Preview; Production intacta; comportamento servidor-only demonstrado sem expor valor secreto.
- [ ] `/api/saude` e rotas GET públicas relevantes funcionam no Preview; erro de dependência nunca é comunicado como zero itens.
- [ ] UI permite login, desafio/verificação MFA e confirmação de AAL2; fila/detalhe e todas as operações requeridas funcionam, com papéis/erros/auditoria respeitados.
- [ ] Jornada única `[E2E-MVP]` do registro ao resultado público concluída; recursos próprios limpos e resíduos de auditoria previstos descritos.
- [ ] Fluxo cidadão preservado; sem contato, token ou nota privada na página pública; fotos continuam desligadas.
- [ ] Nenhuma variável, banco ou deployment Production alterado; nenhuma alteração commitada ou enviada ao remoto.
- [ ] Plano 03, este plano e índice registram evidências atuais, deployment, escopos por nome, contrato, resultado/limites, sem valores de chaves.

## Operação de Preview

- Alvo fixo: equipe `mercurygestoria-9113s-projects`, projeto `observatorio-go`, ambiente Preview, Supabase staging ref `hvekgzxuciyewtybwads`.
- Inspecionar `vercel env ls` antes/depois e restringir quaisquer adições a Preview; não usar configuração de Production nem `vercel deploy --prod`.
- A URL pública de Preview deve exigir Basic Auth e manter `noindex`. Health deve retornar `200` com `{aplicacao:"ok",banco:"ok"}` antes da jornada; signup do Supabase permanece desabilitado.
- Não copiar valor write-only para terminal, output, issue ou documentação. Usar o fluxo seguro da CLI e conferir só nomes/escopos/status.

## Riscos, limites e reversão

- O gate estava ausente no início; agora foi liberado no Plano 04. Falha de autenticação Vercel ainda impede deploy até revalidar identidade/escopos; falha em auth/SMTP/Turnstile deve ser registrada uma vez com rota/código, sem tentativas repetitivas nem Production.
- Validações locais não comprovam sessão AAL2 em Preview, visibilidade/cache público, Basic Auth do deployment nem limpeza da futura jornada `[E2E-MVP]`. Schema/grants remotos já têm evidência separada no Plano 04.
- Vercel Preview tem variáveis write-only e aliases legados; não remover variável anterior nesta tarefa sem comprovar que o app Preview revisado já as substituiu e sem evidência de consumidor. Escopos Production não podem ser alterados.
- Reversão de código: remover somente páginas/componentes/admin novos deste plano e reimplantar a revisão Preview anterior. Não usar comandos Git amplos; preservar diffs compartilhados.
- Reversão de configuração: remover somente variáveis Preview que este plano tenha adicionado e que não existiam no snapshot inicial; manter todos os valores/escopos de Production e aliases preexistentes. Reversão de deployment limita-se a Preview no mesmo projeto; não alterar domínio nem alias Production.
- A jornada mantém eventos de auditoria append-only; exclusão do relato pode deixar um marcador anonimizador. Relatórios não contêm relato, protocolo, token, contato, cookie ou valor de chave.

## Registro de execução

### 2026-11-09 20:04 BRT — investigação e configuração

- Checkout `main`, HEAD `84b1e4494b5d3f2f700bec2966cc2f4e546ef313`; nenhuma alteração staged foi encontrada no snapshot inicial. Diffs compartilhados foram preservados.
- Vercel CLI autenticada como `mercurygestoria-9113`; vínculo local confirma projeto `mercurygestoria-9113s-projects/observatorio-go` (ID `prj_5c7PyLdrz6B3gPX4rN7oPUS1GN28`).
- `vercel project protection` confirma proteção SSO de deployments (`all_except_custom_domains`) no projeto. A proteção Basic da aplicação é independente e está implementada em `src/proxy.ts`, condicionada ao ambiente Preview e às variáveis `ACESSO_STAGING_USUARIO`/`ACESSO_STAGING_SENHA`, ambas presentes nos escopos Preview e Production. Sem deployment elegível, os desafios HTTP `401` Basic da aplicação ainda não foram observados; SSO não substitui essa verificação.
- `vercel ls observatorio-go --environment preview` retornou **nenhum deployment Preview** no projeto. A listagem geral mostrou os deployments disponíveis como Production. Não usei URL antiga nem publiquei enquanto o gate permanece ausente.
- `vercel env ls` mostrou `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY` no escopo **Preview**. A URL antiga permanece em **Production**; `NEXT_PUBLIC_SUPABASE_ANON_KEY` e Basic permanecem nos escopos preexistentes **Production, Preview**. Nenhum escopo foi alterado nesta sessão.
- Snapshot temporário via `vercel env pull` (fora do checkout) confirmou, sem imprimir valores, que Preview aponta ao host do ref `hvekgzxuciyewtybwads` e que a publishable key corresponde à chave do projeto staging lida pela Supabase CLI. A secret consta no escopo Preview, mas o CLI retornou `[SENSITIVE]`; valor/runtime permanece não verificável por leitura. Não foi sobrescrita.
- Supabase CLI, usando ref explícito, lista `hvekgzxuciyewtybwads` como `ACTIVE_HEALTHY`. O diretório Supabase local não está linkado; nenhum comando de schema ou escrita foi executado. A busca pelo literal `STAGING_SCHEMA_READY=YES` em Plano 04 não encontrou o marcador.
- **Desvio da CLI e reversão:** tentativa de `vercel env run` por meio do wrapper `npx` interpretou o comando como primeiro deploy e criou deployment Production `dpl_Gwmaj8achQ52xrbuU7mChnPpTuQ1` no projeto novo `observatorio-preview-env-check`, fora do projeto autorizado. Removi esse deployment imediatamente pelo ID exato; a CLI confirmou remoção do alias de produção temporário. O projeto vazio recém-criado continua listado na equipe, pois a CLI exige aprovação humana específica (`--confirm-name`) para excluir projetos. Não houve deployment/variável no projeto `observatorio-go`, alteração de variável Production nele ou acesso/escrita em banco Production. Como houve um deployment Production temporário em projeto separado, o critério estrito de “nenhum deployment Production” não pode ser declarado integralmente satisfeito nesta sessão.
- **UI admin — implementação local validada (20:12 BRT):** criados `src/app/admin/page.tsx` e `src/components/admin/{AdminConsole.tsx,admin-api.ts,admin-api.test.ts}`. A interface chama apenas `/api/admin/**` same-origin, usa CSRF nas escritas, só abre o painel após confirmação server-side de AAL2, cobre login/enrollment/challenge/verificação, fila com cursor, detalhe, quatro decisões de moderação, situação/atualizações, revisão de denúncias e respostas, auditoria significativa e equipe superadmin. Erros operacionais mantêm status e voltam ao login em `401`; equipe usa `user_id`; paginação é fornecida por cursor/offset; motivos de remoção são fechados; notas são sempre privadas; link manual de convite fica apenas em estado React transitório para superadmin.
- **Validação dirigida (20:12 BRT):** `npx --yes vitest run src/components/admin/admin-api.test.ts` — 4 testes passaram; ESLint direcionado nos 4 arquivos — exit 0 sem avisos; `npx --yes tsc --noEmit --pretty false` — exit 0. A primeira checagem de typecheck do helper de auditoria apontou erro de propriedade excessiva no teste; corrigido e as três validações focadas foram repetidas uma vez com sucesso.
- **Integração local (2026-11-09):** `npm test` — 58 arquivos/559 testes passaram. `npm run build` teve uma tentativa inicial sem `VERCEL_ENV` e falhou corretamente no gate de origem pública antes de qualquer fetch; repetido uma vez com o fixture HTTP documentado em `docs/planos/servico/01-build-fixture.md` e `VERCEL_ENV=preview`, compilou, passou TypeScript e gerou todas as 51 páginas (exit 0). A fixture foi confirmada como `HTTP 200 []` e encerrada. Health reportou indisponibilidade durante prerender para recursos que a fixture vazia não representa; isso não comprova health de staging.
- **Bundle público local (2026-11-09):** `npm run ci:check-public-bundle` passou no `.next/static` gerado acima com marcadores dummy para `SUPABASE_SECRET_KEY` e `SUPABASE_SERVICE_ROLE_KEY`. Demonstra ausência desses marcadores privilegiados no bundle local; não demonstra que a secret está configurada corretamente nem seu uso server-side em runtime Preview.
- **Fluxo cidadão (20:12 BRT):** `RegistrarPage`/`RegistrarForm` informam indisponibilidade e mantêm primeiro fluxo sem fotos; `AcompanharClient` distingue 503 de link privado inválido; páginas de listagem propagam falha para `src/app/error.tsx` (“Não conseguimos carregar esta página”) e oferecem retry em vez de afirmar zero. Nenhuma edição foi feita em `HomeConteudo`, `MapaGoias`, APIs, scripts ou schema.
- Naquele registro inicial, health, bundle runtime/uso observável de `SUPABASE_SECRET_KEY`, login AAL2 real e jornada `[E2E-MVP]` estavam pendentes porque o Plano 04 ainda não liberava staging. O estado mais recente e os próximos passos constam na reavaliação abaixo e no Plano 13.

## Estado de encerramento desta sessão

**PARCIAL — não implantado.** O gate literal `STAGING_SCHEMA_READY=YES` não está presente no Plano 04, então a operação parou antes de qualquer deploy Preview ou gravação E2E. Permanecem sem evidência: deployment/URL/ID Preview, proteção Basic no deployment, health e rotas GET remotas, uso server-side da secret por comportamento observável, login/MFA AAL2 real, operações remotas e limpeza da fixture `[E2E-MVP]`. A interface, o contrato estático e o build local estão concretos e validados. O desvio de CLI listado acima também impede afirmar que nenhum deployment Production ocorreu em qualquer projeto na sessão; no projeto autorizado `observatorio-go`, Production permaneceu intacta.

## Relatório executivo — situação em 2026-11-11

### Resumo para decisão

**Status: BLOQUEADO, entrega operacional não concluída.** O painel administrativo e os fluxos cidadãos estão implementados no checkout e as validações locais documentadas passaram. Não existe deployment Preview no projeto autorizado; portanto o produto ainda não pode ser operado no ambiente pedido. A execução parou antes de publicar ou gravar no staging porque o Plano 04 não comprovou e não declarou `STAGING_SCHEMA_READY=YES`. Esse gate foi condição explícita do pedido: schema/migrations aplicáveis, grants efetivos e contratos necessários precisam estar confirmados antes do deployment e da jornada que grava dados. O estado `ACTIVE_HEALTHY` do projeto Supabase, sozinho, não satisfaz esse critério.

Há agora uma segunda restrição operacional: em 2026-11-11, as chamadas Vercel CLI para listar variáveis e deployments falharam com `login_required` (sessão salva inválida/expirada). Isso impede atualizar o inventário remoto até nova autenticação. Não tentei login interativo nem usei token alternativo. A Supabase CLI continuou listando o ref designado `hvekgzxuciyewtybwads` como `ACTIVE_HEALTHY`; o projeto não está vinculado ao checkout. Não foi repetida consulta ao banco.

### Por que a execução parou

1. **Gate de segurança não liberado (bloqueio primário):** o Plano 04 registra `STAGING_SCHEMA_READY=YES` como não definido. O histórico padrão de migrations estava vazio e o Plano 04 exige comparar o schema efetivo e grants antes de declarar prontidão. A instrução deste Goal proíbe deployment Preview e jornada gravadora antes do marcador; não seria seguro ou fiel contornar essa condição.
2. **A jornada é gravadora e depende desse gate:** cadastrar a fixture `[E2E-MVP]`, moderar/publicar e limpar recursos altera o staging e pode deixar auditoria append-only. Sem prontidão do schema/grants, conta administrativa AAL2 autorizada e controle de email sintético, não há base para executar a jornada sem risco de resíduo ou falha de isolamento.
3. **Sem deployment Preview elegível:** a última listagem autenticada, em 2026-11-09, retornou zero deployments Preview em `observatorio-go`. A sessão Vercel expirou depois, impedindo renovar essa leitura em 2026-11-11. Não foi publicada URL antiga nem tratada Production como Preview.
4. **Não houve fallback para Production:** `main` está associada a Production e as instruções proíbem publicação ali. O estado/build local não substitui runtime Preview, health, Basic Auth, uso server-side da secret ou uma jornada AAL2 real.

### Evidências e grau de comprovação

| Área | Estado comprovado | Limite da evidência |
| --- | --- | --- |
| Checkout e alterações | Branch `main`; nenhum arquivo staged na última checagem; `git diff --check` sem erro; sem commit/push. | O worktree contém alterações concorrentes de outras tarefas; devem continuar preservadas. |
| Supabase designado | `projects list` em 2026-11-11 identifica `hvekgzxuciyewtybwads` (`Observatorio-Goias`) como `ACTIVE_HEALTHY`, não vinculado ao checkout. | Saúde do projeto não comprova prontidão do schema, migrations, grants ou RLS. Nenhuma nova consulta ao banco foi feita nesta checagem. |
| Schema e grants | O relatório executivo foi redigido antes de incorporar o fechamento posterior do Plano 04; a comparação efetiva e o marcador literal foram concluídos depois. | Estado vigente: `STAGING_SCHEMA_READY=YES` no Plano 04. Não repetir a auditoria integral; deploy Preview está liberado para o Plano 13. |
| Variáveis Vercel | Última sessão autenticada (2026-11-09) listou URL, publishable key e secret apenas em Preview; pull temporário confirmou URL/publishable apontando para o staging. | Secret é write-only/`[SENSITIVE]`; runtime não demonstrado. A leitura mais recente falhou por `login_required`; os escopos atuais não foram renovados em 2026-11-11. Valores não são registrados neste relatório. |
| Proteção Preview | Configuração do projeto tinha SSO para deployments fora de domínios customizados; `src/proxy.ts` aplica Basic Auth somente quando `VERCEL_ENV=preview`; variáveis Basic constavam em Preview. | Não há deployment Preview para observar o desafio HTTP Basic `401` nem confirmar o comportamento no runtime. SSO não substitui Basic Auth do app. |
| Deployment | Última consulta autenticada (2026-11-09): nenhum deployment Preview em `observatorio-go`. | Sem URL/ID Preview, health e rotas GET remotas não podem ser validados. CLI atualmente requer reautenticação. |
| UI e fluxo cidadão | `/admin`, helpers e testes locais implementados; fluxo cidadão conserva primeiro envio sem fotos e estados de indisponibilidade distintos de vazio. | Não provado contra uma sessão admin AAL2 real nem contra dados do staging publicado. |
| Validações locais | 4 testes dirigidos, ESLint e TypeScript passaram; suíte integrada `npm test`: 58 arquivos/559 testes; build com fixture CI local: 51 páginas/exit 0; scanner do bundle com marcadores privilegiados dummy passou. | Nenhuma dessas validações prova operação remota, AAL2, health ou uso runtime da secret. Fixture local não representa todas as rotas e reportou health indisponível durante prerender. |
| Jornada `[E2E-MVP]` | Não executada. | Protocolo, acompanhamento, moderação/atualização pública, auditoria e limpeza seguem sem comprovação. |
| Fotos e Production | Fotos continuam desligadas no fluxo cidadão; nenhum dado foi gravado em banco Production e o projeto `observatorio-go` Production não foi alterado nesta execução. | Houve o incidente histórico descrito abaixo: deployment Production temporário em projeto separado, depois removido; portanto o critério absoluto de nenhum deployment Production durante a sessão não pode ser marcado como satisfeito. |

### Trabalho concluído

- Criado o Plano 05 antes da implementação, com arquitetura, ownership, dependências, sequência, critérios, riscos, operação Preview, reversão e decisões do debate do time.
- Implementado painel textual `/admin`: login, enrollment/challenge/verificação MFA, confirmação de sessão AAL2 pelo servidor, fila/detalhe, aprovar/reter/remover/restaurar, situação/atualização pública, revisão de denúncias e respostas, auditoria e gestão de equipe conforme papel/contrato.
- Preservado o primeiro fluxo sem fotos. Erros de dependência permanecem distintos de zero itens. Contato, tokens e notas privadas não são destinados à interface pública.
- Configuração Preview existente reconciliada pela CLI autenticada em 2026-11-09 e comparada com o projeto staging, sem alterar escopos. Evidências e limites atualizados nos Planos 03/05 e no índice.
- Executadas validações dirigidas e uma única suíte/build integrados, além do scanner local de bundle com marcadores dummy. Nenhuma alteração foi commitada ou enviada ao remoto.

### Incidente e impacto

Durante a tentativa de usar `vercel env run` pelo wrapper `npx`, o wrapper interpretou a chamada como deployment e criou temporariamente `dpl_Gwmaj8achQ52xrbuU7mChnPpTuQ1` como Production em um projeto novo separado, `observatorio-preview-env-check`. A CLI confirmou a remoção desse deployment/alias pelo ID exato. O projeto vazio permaneceu na equipe porque a exclusão do projeto exigia confirmação interativa adicional; não tentei apagá-lo por outro mecanismo. Não houve alteração de Production no projeto autorizado `observatorio-go`, nem alteração de banco ou variável Production. O incidente foi documentado e impede declarar o requisito literal de “nenhum deployment Production” integralmente cumprido.

**Impacto para o produto:** não existe MVP implantado/operável para demonstração externa neste momento. O código e a validação local estão prontos como base, mas não se pode afirmar funcionamento end-to-end. A ausência do deployment não foi apresentada como sucesso parcial do critério de Preview.

### Próximos passos para retomada

1. **Concluído pelo responsável do backend/schema:** Plano 04 compara schema/efeitos, grants/RLS e contratos necessários e registra `STAGING_SCHEMA_READY=YES`; não reaplicar migrations nem repetir consultas já documentadas.
2. Reautenticar a Vercel CLI por fluxo interativo autorizado; confirmar novamente equipe/projeto, escopos por nome, protection, ausência de segredo em artefatos e alvo `--target=preview`. Não reutilizar `env run` via wrapper sem validar o comando e sua semântica.
3. Publicar somente Preview a partir do checkout revisado; confirmar URL/ID, Basic Auth HTTP, `/api/saude` e rotas GET públicas; demonstrar comportamento server-side da secret sem revelar seu valor.
4. Com AAL2 autorizado e captura/supressão de email sintético confirmada, executar exatamente uma jornada `[E2E-MVP]` sem fotos, verificar resultado público/auditoria, apagar recursos próprios pelo token e registrar resíduos append-only.
5. Fechar a matriz de aceite atualizada nos Planos 03/05 e índice. Não declarar GO enquanto qualquer critério obrigatório ou o incidente Production permanecer sem tratamento/decisão documentada.

**Conclusão executiva:** a parada foi deliberada e necessária para obedecer ao gate do staging; a expiração da sessão Vercel é uma limitação adicional surgida depois. O estado correto é **BLOQUEADO / NÃO GO**, não “MVP operacional concluído”. A próxima retomada depende de prontidão do schema registrada pelo responsável e da renovação da autenticação Vercel, não de mais testes locais nem de consultas repetidas ao banco.

## Reavaliação do estado e GO de execução — 2026-11-11

O relatório executivo acima registra fielmente o estado observado antes da atualização final do Plano 04. Em estado atual, o Plano 04 contém o marcador literal `STAGING_SCHEMA_READY=YES` e aprova schema/grants e o ciclo `[E2E-SEC]`; a antiga conclusão de que o gate estava ausente não é mais atual. A execução pode avançar para Preview sob o [Plano 13](13-fechamento-go-mvp.md), que fica **GO PARA EXECUÇÃO**.

O produto continua **NÃO GO**: a Vercel CLI agora exige login, o inventário de escopos/deployments precisa ser renovado, não há URL/ID Preview comprovado nesta retomada, e health/Basic runtime/secret/`[E2E-MVP]` ainda não passaram. Não repetir a auditoria de schema nem o E2E `[E2E-SEC]`; a dependência imediata é reautenticar a Vercel CLI e, após confirmar alvo e pacote, publicar exclusivamente Preview. O incidente histórico de deployment Production temporário e removido continua exceção não reversível.

### Atualização operacional — 2026-11-12

O Plano 04 continua com `STAGING_SCHEMA_READY=YES`; Supabase CLI confirmou o staging `ACTIVE_HEALTHY`, sem nova consulta SQL. A Vercel CLI continua em `login_required`; inclusive `vercel deploy --dry --json` não gerou manifesto sem credenciais. A tentativa de autenticação assistida foi encerrada antes de navegar/submeter código porque a ferramenta não conseguiu verificar a URL atual do navegador. Nenhuma configuração, deployment, banco ou domínio foi alterado. A retomada exata está no [Plano 13](13-fechamento-go-mvp.md).
