# Plano 03 — Adotar chaves no staging e abrir a superfície pública

> **Para agentes executores:** trabalhar diretamente em `main`, sem criar branch ou worktree. Seguir `AGENTS.md`: preservar staged e diffs simultâneos, validar cada tarefa em fila e priorizar progresso. Este documento é um plano; não autoriza mudar variáveis, criar/rotacionar chaves, enviar commit ou publicar.

**Goal:** comprovar a migração de consumidores para as chaves Supabase novas no Preview/staging e tornar o site Production acessível sem Basic Auth nem o aviso global de teste, mantendo gravações, fotos e rotas administrativas fechadas conforme seus gates próprios.

**Architecture:** usar a aplicação Vercel Preview como staging e enviar a versão de `main` por `vercel deploy --target=preview`, sem criar uma branch. Configurar as variáveis Preview para o projeto Supabase de staging, validar os caminhos public/secret, e manter Basic Auth e aviso de teste nesse Preview. Em Production, retirar apenas o Basic Auth global e o aviso global; o admin continua exigindo sessão, MFA/AAL2 e CSRF, e escrita pública continua fechada até o Plano 04 e o GO institucional.

**Tech Stack:** Next.js 16.4.3, Vercel CLI/Preview, Supabase, `scripts/contrato-staging.mjs`, `scripts/ci/check-public-bundle.mjs`, Vitest e PGlite.

**Spec:** [roteiro incremental](README.md), [contratos da API](../../api-contratos.md), [runbook de chaves](runbook-chaves-supabase.md), [privacidade e segurança](../../privacidade-e-seguranca.md).

## Restrições globais

- Fazer todo o trabalho no checkout atual de `main`. Não criar nem trocar de branch/worktree. Preview deve ser publicado pelo CLI a partir de uma cópia de deployment seletiva da revisão `main`, sem incluir arquivos concorrentes do worktree.
- Não editar arquivos staged. Se uma tarefa exigir um deles ou houver risco concreto de impacto, parar apenas a parte dependente e informar os caminhos.
- O Vercel `main` é Production. Credenciais Supabase de staging entram somente no ambiente Preview. Nunca misturar ambientes.
- Não rotacionar, revogar nem desativar chaves legadas; o responsável fará as mudanças de rotação no momento GO. Neste plano, a migração técnica de staging pode adicionar novas variáveis `sb_*` e remover aliases somente do Preview depois da validação.
- “Remover login” significa remover Basic Auth do site público Production. Login admin, senha/TOTP, MFA AAL2, cookies seguros, CSRF, papéis do banco e auditoria permanecem obrigatórios.
- No Production, não habilitar registro, denúncia/resposta que dependam de criação de dados, confirmação “também me afeta”, upload ou aprovação de fotos. Não fazer POST de prova contra Production.
- Remover o aviso literal “Ambiente de teste — dados fictícios” somente da versão Production. Manter proteção e aviso no Preview. Não apagar nem disfarçar seed fictício; se Production servir dados de teste, não remover o aviso até os dados serem ocultados por decisão aprovada.
- Preservar `robots: noindex, nofollow` por enquanto. Domínio e indexação pública são decisões posteriores, depois do GO.
- Sem commit/push/deploy Production ou alterações remotas sem autorização específica do responsável para a operação.

## Tarefas

### Task 1 — Confirmar o checkout e preparar Preview sem branch

**Arquivos:** `AGENTS.md`, `.gitignore`, `.vercelignore` (se já existir), `.vercel/project.json` (local e ignorado).

- [x] Registrar `git branch --show-current`, `git rev-parse HEAD`, `git status --short` e `git diff --cached --name-only`. O checkout está em `main`, HEAD `84b1e4494b5d3f2f700bec2966cc2f4e546ef313`; não havia staged. Diffs simultâneos e documentos não rastreados foram preservados.
- [x] Projeto e acesso ao painel foram confirmados pela sessão Vercel: equipe `mercurygestoria-9113s-projects`, projeto `observatorio-go`, `main` Production e domínio `observatorio-go.vercel.app`; o domínio foi mantido.
- [x] CLI Vercel autenticada (`npx vercel whoami`) e projeto vinculado com `npx vercel link --project observatorio-go --scope mercurygestoria-9113s-projects --yes`; `.vercel/project.json` permanece local/ignorado. Nenhum deploy foi feito.
- [x] Antes de preparar deployment, confirmar que não há arquivos staged. Na retomada não havia staged. Não houve commit, push nem deploy; estes passos seguem pendentes de autorização específica.
- [ ] Para excluir diffs simultâneos do pacote CLI, gerar uma cópia temporária a partir do SHA aprovado, não um branch/worktree:

  ```powershell
  $sha = (git rev-parse HEAD).Trim()
  $zip = Join-Path $env:TEMP "observatorio-preview-$sha.zip"
  $src = Join-Path $env:TEMP "observatorio-preview-$sha"
  git archive --format=zip --output=$zip $sha
  Expand-Archive -LiteralPath $zip -DestinationPath $src
  Push-Location $src
  npx vercel link
  npx vercel deploy --target=preview
  Pop-Location
  ```

  Confirmar interativamente equipe e projeto `observatorio-go` antes do deploy. Registrar SHA e lista do pacote. Não executar `vercel deploy` sobre o worktree compartilhado.
- [x] `vercel env ls` antes/depois confirmou a variável URL Production preservada no alvo Production e novas entradas URL/chaves limitadas a Preview; aliases legados continuam presentes nos escopos existentes. Nenhuma variável Production foi editada.

### Task 2 — Separar Basic Auth do site entre Preview e Production

**Files:**

- Modify: `src/proxy.ts`
- Create: `src/proxy.test.ts` (ou o teste de proxy existente, se houver)
- Test: `src/lib/registro/http.test.ts`, `src/lib/registro/imagem-http.test.ts`, `src/lib/registro/participacao-http.test.ts`, `src/lib/registro/limpeza-imagens.test.ts`

- [x] Escrever testes para os estados: Preview sem Basic continua `401`; Preview com credenciais válidas passa; Production sem Basic permite a rota pública `GET`; desenvolvimento local passa; cron só passa pelo proxy e continua validado pelo próprio `CRON_SECRET` na rota.
- [x] Alterar `src/proxy.ts` para exigir Basic somente em Preview. Production não deve emitir `WWW-Authenticate` nem exigir `ACESSO_STAGING_USUARIO/SENHA` para navegar. Respostas seguem `X-Robots-Tag: noindex, nofollow` enquanto a indexação estiver adiada.
- [x] Manter o filtro de métodos/caminhos e o tratamento exclusivo do cron sem ampliar seus privilégios. Não criar exceção que permita acesso anônimo às rotas admin.
- [x] Rodar os testes do proxy e os testes direcionados de gates de escrita/fotos/cron. Corrigir qualquer falha antes de avançar. Resultado anterior: 102 testes direcionados passaram; a suíte geral desta retomada também passou.

### Task 3 — Remover o aviso visual apenas de Production sem rotular conteúdo falso como real

**Files:**

- Modify: `src/app/layout.tsx`
- Modify, se necessário: `src/components/AvisoAmbiente.tsx`
- Test: teste de layout/renderização existente ou novo teste focado para Production e Preview
- Reference: `db/seed/staging_ficticio.sql`, `docs/conteudo-institucional.md`

- [x] Adicionar teste que exija o aviso em Preview e confirme sua ausência em Production. Preservar os avisos e pendências jurídicas das páginas institucionais; o escopo é o banner global e o prompt Basic, não remover explicações legais.
- [ ] Confirmar por leitura segura se Production tem dados fictícios. A origem continua não identificada; o código fail-closed bloqueia leituras públicas Supabase em Production até `SUPABASE_PRODUCTION_PROJECT_REF` corresponder ao ref da URL e existir aprovação explícita. Nenhum conteúdo desconhecido é apresentado como coleção vazia.
- [x] Ajustar o componente para remover o banner global em Production e mantê-lo no Preview; enquanto a origem/dados Production não forem aprovados, o gate de leitura bloqueia conteúdo Supabase. Nenhuma outra mudança visual.
- [x] Manter `robots.index=false` e `follow=false`; a ausência do banner não autoriza indexação nem muda domínio/canonical.

### Task 4 — Validar a migração das chaves no staging Preview

**Files/config:** `src/lib/supabase-keys.mjs`, `.env.example`, Supabase `hvekgzxuciyewtybwads`, variáveis Vercel Preview.

- [x] Confirmar no painel/CLI Supabase o project ref de staging `hvekgzxuciyewtybwads` e a existência de chaves `sb_publishable_*` e `sb_secret_*` desse projeto. Seus valores não foram exibidos nem registrados.
- [x] Configurar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY` somente em Preview, usando os valores do projeto staging. Comparação em memória confirmou ref da URL e igualdade da publishable key com staging; a secret consta no escopo Preview, mas runtime não pôde ser lido pelo CLI e permanece `NÃO VERIFICADA`. Production foi listada antes/depois e preservada. Aliases legados permanecem.
- [ ] Publicar o pacote seletivo de `main` como Preview: `vercel deploy --target=preview`. Não usar `--prod`. Registrar SHA, deployment URL/ID e ambiente.
- [ ] Fazer somente GET para `/api/saude`, `GET /auth/v1/settings` e `npm run contrato:staging` com URL/chave pública do staging. O contrato foi executado sob as variáveis Preview: `0` falhas, `9` verificações de metadados inconclusivas, status `CONTRATO PÚBLICO PARCIAL`; respostas sem linhas passaram, incluindo colunas permitidas e rejeição de `caminho_storage`. `GET /auth/v1/settings` respondeu HTTP 200 e `disable_signup=true`. `/api/saude` aguarda deployment Preview, que não foi autorizado nesta execução.
- [x] Confirmar CI do SHA com `ci:check-public-bundle` e que o scanner não encontra marcador de secret no bundle público. GitHub Actions para o SHA `84b1e44` estava concluído com sucesso; scanner local pós-build passou com marcador sintético.
- [ ] Se houver administrador de staging com MFA AAL2 e o responsável autorizar a leitura da fila/efeito no contador, validar uma chamada de leitura administrativa sem registrar o corpo. Sem esses dois requisitos, registrar `secret key runtime: NÃO VERIFICADA` e seguir as partes independentes; não criar conta nem inventar autorização.
- [x] Se não houver administrador de staging com MFA AAL2 e autorização para leitura da fila/efeito no contador, registrar `secret key runtime: NÃO VERIFICADA` e seguir as partes independentes; não criar conta nem inventar autorização. Nesta retomada, essa leitura não foi autorizada nem executada.
- [ ] Somente depois de confirmar os consumidores server-side com AAL2, remover os aliases antigos do ambiente Preview e publicar de novo o mesmo SHA via CLI. Verificar saúde e signup mais uma vez. Não desativar nem rotacionar as API keys no Supabase.

### Task 5 — Publicar o acesso público controlado em Production

**Files/config:** `src/proxy.ts`, `src/app/layout.tsx`, testes relacionados, Vercel Production.

- [ ] Antes de publicar, confirmar que a configuração Production usa o projeto Supabase de produção ou o estado intencionalmente vazio e que nenhuma credencial Preview será copiada para Production. Não mudar chaves Production neste plano.
- [x] Rodar uma única validação geral local para a revisão: `npm test`, `npm run db:test`, `npm run typecheck`, `npm run lint`, `npm run build` e `npm run ci:check-public-bundle`. Fixture local confirmada por GET `200 []`; sem uso do staging como fixture.
- [ ] Só com aprovação explícita para publicar essa revisão em `main`, enviar apenas os arquivos desta tarefa e os documentos autorizados, sem `HomeConteudo`, `MapaGoias` ou diffs de terceiros. O push cria deployment Production.
- [ ] Após deployment concluído, acessar GET `/`, `GET /api/saude` e GET `/api/dados` sem Basic. Esperado: o app não responder 401 pelo proxy; health só é considerado saudável quando retorna o resultado documentado.
- [ ] Confirmar visualmente/por HTML que o banner global e o realm “Ambiente de teste” sumiram em Production; confirmar que o Preview ainda exige Basic e mostra o aviso.
- [x] Confirmar em teste local, sem executar POST remoto, que registro, imagem, participação e fotos em `VERCEL_ENV=production` falham fechados antes de chamar Supabase. Confirmar que rotas administrativas continuam 401 sem sessão e exigem AAL2/CSRF para ações sensíveis. Cobertura local da suíte direcionada existente e da suíte geral aprovada; nenhuma rota remota foi chamada.
- [x] Registrar o resultado local/remoto observado no [índice](README.md), com base, ambientes, comandos/status e limitações. Nenhum segredo, token, cookie, dado de fila ou conteúdo pessoal foi registrado.

## Critérios de encerramento

- **PREVIEW ADOTADO:** Preview usa as variáveis novas correspondentes ao staging; os caminhos confirmados respondem; aliases só são removidos após validação sem fallback; contrato pode continuar parcial e a secret pode ficar explicitamente não verificada por ausência de AAL2.
- **PRODUCTION PÚBLICO CONTROLADO:** o GET público não exige Basic; o aviso de teste não aparece; Preview permanece protegido; páginas seguem `noindex`; admin/MFA/CSRF continuam ativos; testes comprovam que gravações e fotos ficam fechadas em Production.
- **PARCIAL:** mudanças locais passam, mas falta acesso ao Preview/Production, confirmação de origem dos dados ou autorização específica de publicação. Manter o bloqueio atual até resolver apenas essa dependência.
- **NÃO É GO:** este plano não aprova submissões reais, não completa o Plano 04, não aprova política institucional/jurídica e não rotaciona/revoga chaves legadas.

## Decisões, alternativas e riscos

- Remover Basic global de todos os ambientes foi rejeitado: `src/lib/registro/staging.ts` e `src/lib/registro/servidor.ts` dependem atualmente da proteção real feita em `src/proxy.ts`; retirar o gate no Preview pode abrir a coleta fictícia sem autenticação.
- Remover o login administrativo também foi rejeitado: MFA/AAL2, CSRF e papéis são a fronteira de moderação e precisam permanecer.
- **Dissidência:** segurança prefere terminar toda a Task 04 antes de expor o site; produto/arquitetura priorizam liberar já a leitura pública com os caminhos de escrita comprovadamente fechados. Decisão: permitir somente leitura pública após os critérios locais e a verificação de origem dos dados deste plano; submissões reais e GO aguardam o Plano 04 e o gate institucional.
- Subir staging keys no Production foi rejeitado: `main` acompanha Production. A Vercel documenta Preview como deployment pré-produção e `vercel deploy` sem `--prod` como fluxo de preview; a CLI aceita `--target=preview`. O Preview usa suas próprias variáveis [Deploying a project from the CLI](https://vercel.com/docs/projects/deploy-from-cli) e [Vercel CLI deploy](https://vercel.com/docs/cli/deploy) (consultadas em 2026-10-31).
- Dados fictícios em Production são risco de confiança: a seed versionada é exclusivamente para staging. Confirmar origem do que aparece antes de retirar o aviso; não apagar fixture via este plano.
- A chave antiga permanece ativa e pode continuar como fallback em Production; sua alteração fica para o responsável no GO, conforme instrução explícita.

## Adendo de execução — procedência dos dados de Production (2026-10-31)

**Evidência:** o projeto Vercel `mercurygestoria-9113s-projects/observatorio-go` tem `main` como branch Production e mantém `observatorio-go.vercel.app`. A tela de variáveis mostra `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `ACESSO_STAGING_*` com escopo **Production and Preview**; os valores são write-only. O project ref atual de Production, portanto, não pôde ser confirmado. O `.env.local` local aponta para o staging `hvekgzxuciyewtybwads` e contém aliases legados; não se deve copiá-los a Production.

**Decisão:** leituras Production só liberam depois de duas confirmações: `SUPABASE_PRODUCTION_PROJECT_REF` válido e igual ao host de `NEXT_PUBLIC_SUPABASE_URL`, e `SUPABASE_PRODUCTION_DATA_APPROVED` exatamente `true` depois da auditoria agregada de fixtures. Sem elas, as leituras falham antes da rede, `/api/saude` retorna HTTP 503 com `banco: nao_configurado`, e erros não viram arrays vazios. A partir da correção local registrada às 21:20–21:22, o banner global some em Production independentemente desses dois gates; assim, enquanto a procedência não estiver confirmada, o shell público fica sem aviso global, mas nenhum dado Supabase público é servido. Preview/dev continuam com aviso; admin/MFA/CSRF permanecem separados.

**Cache:** a documentação local do Next 16 informa que o `Build ID` compõe a chave de `use cache`; um novo build não reutiliza as entradas do build antigo. O guard de produção também deve rodar antes de qualquer `fetch`, para que o novo build não gere dados/cache com origem não confirmada.

**Alternativas rejeitadas:** (1) esconder o banner e manter as leituras atuais — poderia apresentar fixture de staging como dado público real; (2) mostrar arrays vazios — seria interpretado como ausência de registros; (3) bloquear o site inteiro — excederia o escopo, pois o shell e as páginas institucionais podem continuar acessíveis.

**Risco e dissidência:** produto perde temporariamente listas, métricas e exportações públicas até o ref Production ser confirmado e configurado. Produto prefere expor leitura pública; segurança exige comprovar a origem primeiro. A decisão mantém o shell público e o Preview de staging, mas deixa conteúdo dinâmico fechado até essa evidência. Este adendo não autoriza mudar qualquer variável Production, deploy ou publicação.

## Próxima ação operacional preparada

### Confirmar origem de Production sem expor chaves

O dado ausente é somente o host/ref da variável `NEXT_PUBLIC_SUPABASE_URL` no ambiente Production Vercel. A sessão do painel marca a variável como Secret/write-only; `npx supabase projects list` retorna projetos acessíveis, mas não prova qual deles está configurado na Vercel. Num terminal autenticado e já ligado a `mercurygestoria-9113s-projects/observatorio-go`, o responsável pode imprimir apenas o ref (não grava `.env` nem mostra chaves):

```powershell
npx vercel env run -e production -- node -e 'const u=new URL(process.env.NEXT_PUBLIC_SUPABASE_URL||"");const m=u.hostname.match(/^([a-z0-9]{20})\.supabase\.co$/);if(!m)process.exit(2);console.log(m[1]);'
```

Conferir esse ref no painel/lista de projetos Supabase e verificar que o projeto é o alvo de produção pretendido. Só depois, no SQL Editor desse projeto confirmado, executar uma consulta agregada de leitura que não retorna linhas pessoais:

```sql
begin transaction read only;

select
  count(*) filter (where protocolo like 'TESTE-%') as registros_fixture,
  count(*) filter (
    where protocolo not like 'TESTE-%'
      and not (moderacao = 'removido' and motivo_remocao = 'Exclusão solicitada pelo titular')
  ) as demais_ocorrencias
from public.ocorrencias;

rollback;
```

Critério exato: fixture é registro cujo `protocolo` começa com `TESTE-`, marcador usado por `db/seed/staging_ficticio.sql`. `demais_ocorrencias` conta protocolos não marcados, exceto resíduos anonimizados com `moderacao='removido'` e `motivo_remocao='Exclusão solicitada pelo titular'`. A consulta não seleciona conteúdo de relatos; executar no projeto confirmado, em transação `READ ONLY`, e registrar somente as duas contagens. Se o esquema divergir ou a transação read-only não for aceita, não adaptar para leitura de linhas: registrar como inconclusivo e pedir ao responsável pela base uma consulta agregada equivalente.

Não definir `SUPABASE_PRODUCTION_DATA_APPROVED=true` se houver fixture ou se origem/contagem continuar inconclusiva. Não compartilhar URL completa nem chaves no chat; bastam resultado agregado e decisão do responsável.

### Separar variáveis Preview sem editar o valor Production

Vercel documenta operações por ambiente: `vercel env rm [name] [environment]` e `vercel env add [name] [environment]`; configuração Preview pode ser separada sem alterar valor-alvo Production ([CLI env](https://vercel.com/docs/cli/env)). A feature branch-specific não é adequada aqui: o deployment vem de um pacote CLI sem branch, e `main` é Production; a documentação trata branches atribuídas a variáveis Preview como branches Preview ([variáveis por branch](https://vercel.com/docs/environment-variables), [deploy de repositórios Git](https://vercel.com/docs/git)). O time Vercel está no plano Hobby, sem Custom Environments.

No diretório do pacote seletivo da revisão, o administrador autenticado deve confirmar `vercel link` para equipe/projeto corretos, então executar interativamente (sem `--yes`, sem `--value`, sem pipes e sem valores de segredo nos argumentos):

```powershell
npx vercel env ls production
npx vercel env ls preview
npx vercel env rm NEXT_PUBLIC_SUPABASE_URL preview
npx vercel env add NEXT_PUBLIC_SUPABASE_URL preview --type config
npx vercel env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY preview --type config
npx vercel env add SUPABASE_SECRET_KEY preview --type secret
npx vercel env ls production
npx vercel env ls preview
```

Ao prompt de valor, selecionar/copiar as credenciais do projeto staging diretamente do painel Supabase para o terminal; não as imprimir, escrever em arquivo, colar no chat nem salvar no histórico do shell. Se `env rm ... preview` indicar remoção do alvo Production ou do registro inteiro, cancelar. A listagem final deve mostrar `NEXT_PUBLIC_SUPABASE_URL` ainda em Production e separada em Preview; as duas chaves novas somente em Preview. Esse passo não cria deployment e não remove aliases legados. Para comprovar que Production não perdeu o valor durante a separação, executar antes e depois o comando seguro de extração do ref acima e comparar somente os refs.

## Registro de execução — retomada (2026-10-31, 21:02–21:04 BRT)

- **Checkout:** `main`, HEAD `84b1e4494b5d3f2f700bec2966cc2f4e546ef313`; `git diff --cached --name-only` vazio. Diffs de outras tarefas e documentos não rastreados foram preservados. Nenhum commit, push ou deploy foi feito.
- **Vercel:** sessão autenticada confirmou equipe `mercurygestoria-9113s-projects`, projeto `observatorio-go`, `main` como Production e domínio atual `observatorio-go.vercel.app`; domínio não foi alterado. O CLI está desconectado e não existe `.vercel/project.json`. A lista de variáveis mostra `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e aliases `ACESSO_STAGING_*` no escopo Production and Preview; valores são write-only. Não há variáveis `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` ou `SUPABASE_SECRET_KEY` configuradas.
- **Tentativa segura de preparar Preview:** o formulário não esclarece se salvar somente a mudança de escopo de `NEXT_PUBLIC_SUPABASE_URL` preserva o valor Production oculto. A edição foi cancelada sem salvar; nenhuma variável foi alterada. Preview continua sem configuração própria confirmada e não foi implantado.
- **Supabase:** CLI autenticada confirmou o projeto staging `hvekgzxuciyewtybwads` e a existência dos tipos novos `sb_publishable` e `sb_secret`, além dos tipos legados. Nenhum valor foi exibido ou registrado. `.env.local` aponta ao staging e tem somente os aliases legados para os consumidores; não foi alterado. `secret key runtime: NÃO VERIFICADA` por ausência de leitura administrativa autorizada com AAL2.
- **Production / dados:** não foi possível confirmar o ref Supabase de Production nem a presença/ausência de dados fixture, pois o valor da URL no painel é write-only. O código local agora bloqueia fetch público e HEAD de saúde em `VERCEL_ENV=production` enquanto `SUPABASE_PRODUCTION_PROJECT_REF` estiver ausente ou não corresponder exatamente ao host configurado. O shell pode ser público; conteúdos Supabase ficam fechados. Essa revisão não foi publicada, portanto esse comportamento ainda não está ativo no deployment Production.
- **Alterações locais:** `src/proxy.ts` mantém Basic Auth somente em Preview, com cobertura de cron preservada e `noindex`; `src/components/AvisoAmbiente.tsx` oculta o aviso global somente em Production; `src/lib/supabase-origin.ts`, `src/lib/dados/rest.ts` e `/api/saude` implementam o bloqueio fail-closed por ref. `.env.example` documenta `SUPABASE_PRODUCTION_PROJECT_REF` vazio por padrão. Login admin/MFA/AAL2/CSRF e gates das escritas não foram removidos. Avisos jurídicos permanecem. O domínio e `robots.index=false/follow=false` permanecem inalterados.
- **Validação geral local (uma execução):** `npm test` — 57 arquivos, 551 testes passaram; `npm run db:test` passou; `npm run typecheck` passou; `npm run lint` terminou sem erros, com um aviso preexistente de `<img>` em `src/app/problema/[id]/opengraph-image.tsx`; fixture `node scripts/ci/build-data.mjs` respondeu `GET /rest/v1/municipios` HTTP 200 com `[]`; `npm run build` exit 0, 50 páginas geradas; `npm run ci:check-public-bundle` passou com marcador sintético. O build registrou respostas de saúde 503 sob configuração dummy; isso não valida saúde remota. `git diff --check` terminou sem erros; o Git emitiu apenas avisos de conversão CRLF.
- **Estado:** **PARCIAL**. Código e testes locais concluídos. Preview não adotado; Production atual não recebeu esta revisão; origem dos dados Production inconclusiva. As variáveis Production permaneceram intocadas. Sem POST remoto, leitura de fila, deploy ou rotação/revogação de chaves.
- **Próxima ação externa exata:** administrador Vercel deve fornecer uma operação que converta a URL compartilhada em Production-only sem substituir seu valor oculto, criar URL e as duas chaves novas somente para Preview com valores do staging e autorizar/acessar o CLI para deploy Preview seletivo; após isso executar apenas as leituras GET previstas. Separadamente, responsável deve confirmar por fonte autorizada a origem/ref dos dados Production antes de decidir o GO. A publicação desta revisão em Production depende de aprovação explícita futura.

## Registro de execução — retomada seguinte (2026-10-31, 21:12–21:14 BRT)

- **Ambiente/checkout:** local, `main`, HEAD `84b1e4494b5d3f2f700bec2966cc2f4e546ef313`; sem arquivos staged. Nenhum deployment ou mudança remota. Diffs concorrentes foram preservados.
- **Verificação Vercel/Supabase:** `npx supabase projects list` autenticado retorna vários projetos, incluindo o staging `hvekgzxuciyewtybwads`; a lista não associa nenhum ao valor Vercel Production. O dado faltante é o ref derivado do host Production de `NEXT_PUBLIC_SUPABASE_URL`. Vercel CLI está desconectado; a variável continua write-only no painel. Nenhum GET de dados/health remoto foi feito.
- **Fail-closed reforçado:** o guard agora só libera em Preview/desenvolvimento/teste local, ou em Production quando (a) URL é `https://<20-char-ref>.supabase.co` válido, (b) o ref corresponde a `SUPABASE_PRODUCTION_PROJECT_REF`, e (c) `SUPABASE_PRODUCTION_DATA_APPROVED` é exatamente `true`. Vercel Production com `VERCEL_ENV` vazio/desconhecido também bloqueia. Falha de saúde é HTTP 503 com `banco: nao_configurado`; exportação retorna indisponibilidade genérica, nunca `[]`. O aviso global só some em Production quando os dois gates passam; caso contrário permanece. Preview continua com Basic e aviso.
- **TDD/validação direcionada:** o novo teste reproduziu o caminho aberto com `NODE_ENV=production` e `VERCEL_ENV` vazio (o fetch era chamado); após a correção, `npm test -- src/lib/dados/rest.test.ts src/app/api/saude/route.test.ts src/components/AvisoAmbiente.test.ts` passou, 3 arquivos/22 testes. ESLint direcionado e `npm run typecheck` passaram. Sem suíte/build geral repetidos.
- **Rota operacional Vercel investigada:** documentação atual da CLI permite remover/adicionar variável por ambiente. O caminho preparado é remover somente o alvo Preview de `NEXT_PUBLIC_SUPABASE_URL`, recriá-la Preview-only e adicionar as duas chaves novas Preview-only; conservar Production e conferir somente o ref antes/depois. Não foi executado por CLI Vercel sem sessão. A alternativa branch-specific `main` foi rejeitada porque `main` é Production e branch-specific Preview pode classificá-la como Preview; Custom Environments exigiriam plano Pro/Enterprise, enquanto a equipe observada é Hobby. Os comandos sem valores estão no bloco “Próxima ação operacional preparada” acima.
- **Resultado:** **PARCIAL**. Ref e fixture Production não confirmados; variáveis Preview ainda não separadas; Preview não implantado. Próximo passo do responsável: executar o bloco de configuração no CLI Vercel autenticado e obter do comando de extração apenas o ref Production, comparar no painel Supabase, fazer a consulta SQL agregada indicada, e só então decidir se aprova conteúdo e aviso Production. Nunca compartilhar API keys no chat. O deploy e GO continuam pendentes.

## Registro de execução — retomada operacional (2026-10-31, 21:20–21:22 BRT)

- **Estado do checkout:** `main`, SHA `84b1e4494b5d3f2f700bec2966cc2f4e546ef313`; `git diff --cached --name-only` vazio. Os diffs rastreados e documentos não rastreados já presentes foram preservados; nenhum commit, push ou deploy.
- **Sessões e Vercel:** `npx vercel whoami` respondeu `Logged out`. A janela Chrome autenticada abriu `vercel.com/mercurygestoria-9113s-projects/observatorio-go/settings/environment-variables`; painel confirma o projeto `observatorio-go`, equipe `mercurygestoria-9113s-projects`, plano Hobby e variáveis `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ACESSO_STAGING_USUARIO` e `ACESSO_STAGING_SENHA` em `Production and Preview`. Não aparecem `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` nem `SUPABASE_SECRET_KEY`. Valores são write-only. A tela não expôs um fluxo inequívoco para criar valor Preview exclusivo preservando o valor Production oculto. A tentativa de interação por coordenada mudou para outra guia/projeto e não salvou nada; nenhuma variável remota foi alterada. Domínio `observatorio-go.vercel.app` e `main` Production permanecem conforme leitura anterior.
- **O que a sessão permite e o que falta:** existe sessão web autenticada para leitura da configuração, mas não uma operação segura e verificável de escrita. O CLI autenticado é necessário para `vercel env run -e production` imprimir apenas o ref efetivo e para alterar escopos de ambiente por comando. Alternativamente, o administrador deve criar/editar as entradas em tela com alvo explicitamente `Preview`, confirmar que a URL Production existente continua no escopo `Production` sem alteração de valor e verificar antes/depois as listas de ambientes; não salvar se a UI só oferecer uma mudança compartilhada. Valores Supabase devem ser selecionados no painel do projeto staging e inseridos diretamente no gerenciador Preview, nunca no chat.
- **Projeto staging e sondas:** a verificação anterior via Supabase CLI confirmou `hvekgzxuciyewtybwads` e a existência de tipos de chave `sb_publishable`/`sb_secret`, sem revelar valores. Não havia variáveis Preview novas configuradas; nenhuma sonda GET foi repetida nem operação mutável executada. Contrato staging/Preview continua **NÃO VALIDADO nesta retomada**; a última validação existente permanece parcial e não prova leitura administrativa/secret runtime.
- **Origem/contagens Production:** não foi possível obter `NEXT_PUBLIC_SUPABASE_URL` efetiva Production sem revelar valor ou ter Vercel CLI autenticado. A lista de projetos Supabase não associa o projeto configurado ao projeto Vercel. Portanto nenhuma consulta foi executada em banco Production e nenhuma contagem fixture foi inventada. A nova instrução SQL usa `BEGIN TRANSACTION READ ONLY`/`ROLLBACK`, conta apenas protocolos `TESTE-%` da seed fictícia e demais ocorrências não anonimizadas, sem selecionar conteúdo. `SUPABASE_PRODUCTION_DATA_APPROVED` permanece **NÃO CONFIGURADA/NÃO AUTORIZADA**.
- **Correção local e gates:** a inspeção encontrou que o banner ainda aparecia em Production enquanto a origem não estava aprovada, apesar do pedido de removê-lo. Teste primeiro falhou com o aviso presente; `AvisoAmbiente` agora retorna `null` em Production sem consultar os gates de leitura. Leituras Supabase continuam bloqueadas até ref/aprovação; `rg` não encontrou consumidor cliente `createClient` direto no código da aplicação. Proxy local deixa Production sem Basic e mantém Preview com Basic; aviso continua Preview; `X-Robots-Tag: noindex, nofollow`, sessão/MFA/AAL2/CSRF admin e gates de escrita/fotos permanecem. Esta revisão não foi publicada e não comprova o deployment público atual.
- **Validação direcionada:** `npm test -- src/components/AvisoAmbiente.test.ts src/lib/dados/rest.test.ts src/app/api/saude/route.test.ts` passou — 3 arquivos/22 testes; lint direcionado do componente/teste e `npm run typecheck` passaram. O primeiro teste TDD falhou pelo banner antigo em Production; após a correção passou. Nenhuma suíte geral, build ou GET remoto foi repetido. A auditoria SQL foi documentada como transação read-only; `git diff --check` e verificação local de whitespace passaram.
- **Estado:** Plano 03 **PARCIAL COM IMPLEMENTAÇÃO LOCAL VALIDADA; adoção Preview e publicação Production NÃO COMPROVADAS**.
- **Ação externa exata:** um administrador com acesso Vercel ao projeto deve autenticar o CLI já ligado a `mercurygestoria-9113s-projects/observatorio-go` (ou usar a UI garantindo Preview-only) e: (1) capturar o ref Production com o comando seguro abaixo e conferir no Supabase; (2) gravar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY` apenas em Preview com os valores do projeto staging, manter aliases até rollout validado e confirmar Production intacta; (3) executar a consulta SQL em `READ ONLY` no projeto Production confirmado e compartilhar somente ref e contagens agregadas. Não compartilhar chaves. Não definir `SUPABASE_PRODUCTION_DATA_APPROVED=true` sem ref confirmado e contagem `registros_fixture=0`; o deploy Preview, deploy Production, domínio, chaves de Production e GO continuam fora desta execução.

## Registro de execução — retomada sem Computer Use (2026-10-31, 21:43–21:47 BRT)

- **Checkout:** `main`, HEAD `84b1e4494b5d3f2f700bec2966cc2f4e546ef313`; `git diff --cached --name-only` vazio. Diffs já existentes foram preservados. Nesta retomada, apenas este Plano 03 e o índice foram atualizados; sem commit, push, deploy, alteração de domínio, chave ou variável Production.
- **Token Vercel:** verificação booleana sem imprimir valores: `VERCEL_TOKEN` ausente; nenhuma variável de ambiente com nome `VERCEL_*TOKEN`/`VERCEL_*AUTH` configurada; `%USERPROFILE%\.vercel\auth.json` ausente; fontes usuais `%LOCALAPPDATA%\Vercel\auth.json` e `%APPDATA%\Vercel\auth.json` ausentes. Registro anterior de `npx vercel whoami`: `Logged out`. Não tentei obter credenciais nem contornei a autenticação.
- **Sessão web e escopos:** a leitura anterior do painel autenticado confirmou o projeto/equipe corretos, plano Hobby e variáveis antigas em **Production and Preview**, com valores write-only; as duas variáveis novas não estavam listadas. No formulário, o ambiente inicial aparecia como Production; o campo de valor ficou vazio e nada foi salvo. A ferramenta Computer Use encerrou quando não pôde determinar a URL atual com confiança. Conforme orientação desta retomada, não foi chamada novamente. A Vercel documenta escopo Preview separado (`vercel env add <nome> preview`), portanto a operação é possível com autenticação; não foi aplicada nesta sessão sem token/CLI. Referências: [variáveis por ambiente](https://vercel.com/docs/environment-variables/manage-across-environments) e [CLI `vercel env`](https://vercel.com/docs/cli/env).
- **Projeto Supabase:** `npx supabase projects list` retornou metadados, com aviso de que este checkout não está ligado (`Cannot find project ref. Have you run supabase link?`; projetos listados como `linked:false`). O projeto `hvekgzxuciyewtybwads` consta como `Observatorio-Goias`, `ACTIVE_HEALTHY`, e é staging conhecido. A mesma lista inclui projetos sem vínculo demonstrável com Vercel; nenhum foi tratado como Production nem consultado aleatoriamente. O comando não prova o ref usado pelo deployment Production.
- **GETs Production e bundle:** script Node somente GET, sem imprimir corpo, cabeçalhos de chave ou recursos completos:
  - `GET https://observatorio-go.vercel.app/`, `/api/saude` e `/api/dados`: todos `401`, com `WWW-Authenticate` presente.
  - `GET` ao URL do deployment identificado no painel: `302` para host `vercel.com`, caminho `/sso-api`; portanto o HTML entregue era a barreira SSO, não a página da aplicação.
  - A varredura tentou extrair apenas refs do HTML/JS. Como o alias público retornou `401` e o deployment retornou SSO, nenhum script público da aplicação foi obtido e nenhum ref Supabase foi identificado. Nenhuma chave foi impressa, procurada ou registrada.
- **Auditoria Production:** não executada porque a origem/ref continua sem prova. A CLI autenticada lista o projeto staging, mas não fornece evidência de qual projeto está ligado à variável write-only Production da Vercel. Nenhum projeto candidato foi consultado, nenhuma linha ou relato foi lido e nenhuma contagem foi inventada. `SUPABASE_PRODUCTION_DATA_APPROVED` continua sem aprovação.
- **Preview:** variáveis de Preview não estão confirmadas. Não executei as sondas do contrato porque o deployment Preview ainda não tem URL e chaves de staging comprovadamente isoladas. Nenhuma operação mutável foi executada.
- **Inspeção local desta retomada:** leitura de `src/proxy.ts`, `src/components/AvisoAmbiente.tsx` e testes: proxy exige Basic somente em `VERCEL_ENV=preview`, falha fechado sem credenciais e mantém o cabeçalho `noindex, nofollow`; cron exato continua delegado ao próprio `CRON_SECRET`. O aviso retorna `null` em Production e aparece em Preview/dev. `src/lib/supabase-origin.ts` mantém leituras Production bloqueadas sem ref que corresponda ao URL e sem aprovação explícita; `src/lib/registro/staging.ts` bloqueia escritas em Production. `fotosHabilitadas()` também recusa Production. `requireAdmin` preserva validação de sessão, verificação `aal2` e CSRF nas ações não-GET/HEAD. `src/app/layout.tsx` mantém `robots.index=false` e `follow=false`.
- **Validações:** não houve mudança de código nesta retomada; foram reutilizados os testes direcionados já registrados (3 arquivos/22 testes do aviso, dados e saúde; lint direcionado e typecheck passaram). Não repeti suíte geral/build. Os documentos foram verificados com `git diff --check` e checagem local de whitespace; staged continua vazio.
- **Conclusão:** **NÃO GO — ação do responsável necessária**. O comportamento local está validado, mas a revisão atual não foi implantada; o domínio Production ainda responde `401`. A adoção de Preview, a procedência de Production e a auditoria de fixtures permanecem não comprovadas.
- **Ação operacional exata:** responsável com sessão Vercel autenticada deve, no projeto `mercurygestoria-9113s-projects/observatorio-go`, adicionar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY` com escopo **Preview** e valores do projeto staging; listar escopos antes/depois para confirmar Production intacta. Na mesma sessão CLI, extrair apenas o ref Production usando o comando já documentado acima. Conferir esse ref no Dashboard Supabase e executar no projeto confirmado a consulta agregada em `READ ONLY` já documentada. A evidência mínima de retorno é: escopos por nome, ref Production (não URL/chaves) e as duas contagens agregadas. Até então, manter bloqueada a leitura de dados Production e `SUPABASE_PRODUCTION_DATA_APPROVED` sem valor aprovado. O GO, commit/push/deploy e alterações de domínio continuam fora desta execução.


## Registro de execução — configuração Preview e tentativa de origem Production (2026-10-31, 22:13 BRT)

- **Checkout:** `main`, HEAD `84b1e4494b5d3f2f700bec2966cc2f4e546ef313`; `git diff --cached --name-only` vazio. Diffs rastreados e documentos não rastreados concorrentes preservados. Nenhum commit, push, deploy, alteração de domínio ou mudança em variáveis/dados Production.
- **Vercel CLI:** `npx vercel whoami` confirmou a conta autenticada; `npx vercel link --project observatorio-go --scope mercurygestoria-9113s-projects --yes` vinculou o checkout ao projeto autorizado. `main` continua Production e o domínio existente foi mantido.
- **Escopos Preview/Production:** antes/depois de `vercel env ls`, a URL Supabase legada ficou no alvo Production; a URL e as novas `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`/`SUPABASE_SECRET_KEY` foram adicionadas somente em Preview. As aliases legadas foram mantidas nos escopos existentes. A comparação em memória confirmou `NEXT_PUBLIC_SUPABASE_URL` apontando ao ref staging `hvekgzxuciyewtybwads` e publishable key igual à chave atual desse projeto. Valores nunca foram exibidos ou registrados. O tipo Secret não é entregue por `vercel env run` (aviso de que valores Secret não podem ser puxados); portanto, `SUPABASE_SECRET_KEY` está configurada e listada em Preview, mas seu valor de runtime e o consumidor server-side permanecem **NÃO VERIFICADOS**. Sem leitura administrativa com MFA/AAL2 autorizada.
- **Sondas somente GET:** `scripts/contrato-staging.mjs`, executado via `vercel env run --environment preview` em diretório temporário sem `.env.local`, terminou com `0` falhas e `9` verificações de metadados inconclusivas: `CONTRATO PÚBLICO PARCIAL`. Respostas de colunas permitidas usaram limite zero/sem linhas; colunas da allowlist passaram e `caminho_storage` foi rejeitado. `GET /auth/v1/settings` retornou HTTP 200 e `disable_signup=true`. Nenhuma mutação foi feita. `/api/saude` da aplicação Preview não foi consultada porque não houve deployment Preview nesta execução.
- **Origem Production — leitura Vercel:** a API autenticada listou apenas metadados da entrada `NEXT_PUBLIC_SUPABASE_URL` no alvo Production. GET direcionado ao registro retornou `decrypted=false` e omitiu o campo de valor. O processo foi limitado àquela variável e nenhum valor foi impresso; portanto, o ref Production continua **NÃO IDENTIFICADO**. A variável Production não foi alterada. GETs públicos previamente registrados seguem bloqueados por `401`/SSO, sem bundle do app que permita inferir o host.
- **Supabase e auditoria:** `npx supabase projects list --output json` confirmou quatro projetos na conta, incluindo o staging conhecido `hvekgzxuciyewtybwads`; a listagem não relaciona projeto algum à variável Vercel Production. `npx supabase db query --help` confirma que a leitura conectada requer escopo `database_read`. Como o ref Production não foi identificado, nenhum banco candidato foi consultado e a auditoria de contagens `READ ONLY` não foi executada. Nenhum relato, conteúdo pessoal ou linha foi lido. `SUPABASE_PRODUCTION_DATA_APPROVED` não foi habilitada.
- **Código local já validado:** `src/proxy.ts` deixa Production sem Basic e conserva Basic no Preview; `AvisoAmbiente` oculta o aviso global somente em Production; `src/lib/supabase-origin.ts` mantém leituras Production fail-closed sem ref correspondente e aprovação; `layout.tsx` conserva `index=false`/`follow=false`. As validações direcionadas anteriores seguem válidas porque nenhum código foi alterado nesta retomada: admin exige sessão/MFA AAL2/CSRF, escritas e fotos continuam bloqueadas em Production. Deployment atual não recebeu esta revisão.
- **Higiene local:** o `vercel link` criou `.vercel/project.json` ignorado e acrescentou regras Vercel no `.gitignore`. Removi somente a linha `VERCEL_OIDC_TOKEN` criada durante a operação do `.env.local`, preservando as demais entradas. O valor não foi impresso nem copiado para registro.
- **Resultado:** **NÃO GO — ação do responsável necessária**. Configuração Preview está separada e o caminho público do contrato passou parcialmente, mas a secret não tem runtime confirmado, o ref/dados Production não podem ser auditados, e não houve deployment Preview/Production. O critério de Preview adotado permanece incompleto; Production continua bloqueada por fail-closed e o deployment público atual segue sem esta mudança local.
- **Ação operacional exata:** um owner/admin Vercel deve obter localmente o valor configurado de `NEXT_PUBLIC_SUPABASE_URL` no alvo Production (a API disponível para esta sessão não tem permissão de descriptografá-lo) e compartilhar somente o ref extraído, nunca a URL ou qualquer chave. Com o ref confirmado no painel Supabase, um operador com `database_read` executa a consulta agregada read-only já documentada e retorna somente as contagens de fixtures. Só com ref confirmado e zero fixtures o responsável pode decidir uma aprovação explícita; até lá, deixar `SUPABASE_PRODUCTION_DATA_APPROVED` ausente e as leituras bloqueadas. Deploy e aprovação GO permanecem decisões separadas.

### Adendo de leitura Production — 2026-10-31, 22:14 BRT

- Repeti `vercel env run --environment production` em diretório temporário isolado, contendo apenas `.vercel/project.json` e um script que imprime exclusivamente um ref válido ou `PRODUCTION_REF_UNAVAILABLE`; resultado: `PRODUCTION_REF_UNAVAILABLE`. O script não imprimiu a URL nem o valor bruto. O GET direcionado da API Vercel já havia confirmado `decrypted=false` e ausência do campo `value`; portanto o ref não pode ser derivado por esta sessão autenticada.

## Registro de execução — Plano 05, estado Vercel e escopos (2026-11-09, 20:04 BRT)

- **Projeto confirmado:** Vercel CLI autenticada como `mercurygestoria-9113`, `observatorio-go` na equipe `mercurygestoria-9113s-projects`, project ID `prj_5c7PyLdrz6B3gPX4rN7oPUS1GN28`. O checkout permanece em `main`, HEAD `84b1e4494b5d3f2f700bec2966cc2f4e546ef313`.
- **Escopos atuais por nome:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY` aparecem somente em **Preview**. Snapshot isolado confirmou URL com host do staging `hvekgzxuciyewtybwads.supabase.co` e publishable key correspondente ao projeto staging. `SUPABASE_SECRET_KEY` consta como Secret Preview, mas Vercel retorna `[SENSITIVE]` ao pull; seu valor e uso runtime ainda não foram comprovados. Não foi necessário alterar/duplicar as três variáveis nesta execução.
- **Production preservada no projeto autorizado:** a URL legada continua no escopo **Production** e `NEXT_PUBLIC_SUPABASE_ANON_KEY`/Basic nos escopos preexistentes **Production, Preview**. A listagem posterior confirmou os mesmos nomes/escopos. Nenhuma variável, banco, domínio ou deployment do projeto `observatorio-go` Production foi modificado.
- **Deployment Preview:** **não feito**. O Plano 04 registra atualmente `STAGING_SCHEMA_READY=YES` como não definido, histórico de migrations remoto vazio e comparação efetiva do schema/grants em aberto. Portanto URL/ID de deployment Preview e health `/api/saude` não existem nesta sessão; contratos GET do Preview e jornada `[E2E-MVP]` permanecem não executados.
- **UI administrativa local:** `/admin` e seus componentes novos passaram 4 testes direcionados, ESLint e TypeScript. Eles usam apenas os handlers same-origin; isso não prova AAL2, secret server-side nem operações remotas sem deployment e jornada autenticada.
- **Desvio e reversão de CLI:** um comando `vercel env run` repassado pelo wrapper `npx` foi interpretado como primeiro deploy e criou temporariamente o deployment Production `dpl_Gwmaj8achQ52xrbuU7mChnPpTuQ1` no projeto separado `observatorio-preview-env-check`. A remoção pelo ID exato foi confirmada pela CLI. O projeto vazio permanece na equipe porque excluir o projeto exige aprovação explícita da CLI. Esse deployment não pertence ao projeto autorizado `observatorio-go`, mas a ocorrência está registrada no Plano 05; não afirmar que nenhum deployment Production ocorreu em qualquer projeto durante a sessão.
- **Resultado atualizado do Plano 03:** **PARCIAL / NÃO GO**. Configuração nominal e correspondência de URL/publishable em Preview foram verificadas; a secret ainda não tem prova de runtime, não há deployment Preview/health/jornada, e a procedência/dados Production continuam fora deste plano. O próximo passo é aguardar o gate de schema no Plano 04 e então fazer somente Preview.
- **Validação local vinculada ao Plano 05 (2026-11-09):** suite integrada `npm test` passou em 58 arquivos/559 testes; build com fixture CI local e escopo simulado Preview passou (51 páginas, exit 0). Isso não equivale a health ou leitura remota; o health local encontrou fixture indisponível para rotas não representadas. Deployment, runtime da secret e fluxo E2E continuam bloqueados pelo gate do Plano 04.
- **Bundle público:** scanner do build local passou com marcadores dummy para as duas classes de chave privilegiada; resultado não substitui a comprovação de runtime server-side no Preview.
- **Proteção Vercel (2026-11-09):** `vercel project protection` confirma SSO para deployments fora de domínios customizados. A proteção Basic do app Preview é feita por `src/proxy.ts` e usa as variáveis `ACESSO_STAGING_USUARIO`/`ACESSO_STAGING_SENHA`, presentes nos escopos Preview e Production; o challenge HTTP da aplicação não foi comprovado sem deployment Preview.
- **Inventário de deployments (2026-11-09):** `vercel ls observatorio-go --environment preview` não encontrou deployment Preview no projeto; nenhuma URL/ID Preview atual pode ser registrada.

### Reavaliação do gate e sequência de fechamento — 2026-11-11

- O estado anterior acima preserva a leitura autenticada de 09/11. O Plano 04 foi atualizado depois com `STAGING_SCHEMA_READY=YES`: schema/efeitos 001–022 comparados, 023/024 aplicadas/verificadas, grants/RLS conferidos e ciclo `[E2E-SEC]` concluído. Portanto, a afirmação antiga de gate ausente deixou de ser atual.
- Vercel CLI em 11/11 retornou `login_required`; não foi possível renovar o inventário de escopos ou deployments. Supabase CLI ainda lista o staging pelo ref explícito como `ACTIVE_HEALTHY`. Isso não substitui a revalidação Vercel antes da publicação.
- Novo [Plano 13](13-fechamento-go-mvp.md) recebeu **GO para execução**. Plano 03 permanece **PARCIAL** até haver Preview real, health, GETs e comportamento server-side observado. Nenhuma configuração foi alterada por este adendo.

### Retomada da execução — 2026-11-12

- Supabase CLI continua listando o ref staging designado como `ACTIVE_HEALTHY`; não houve nova consulta SQL porque o Plano 04 já traz a auditoria completa e `STAGING_SCHEMA_READY=YES`.
- Vercel CLI segue sem autenticação (`login_required`); não foi possível atualizar os escopos ou deployment list. A tentativa de `--dry --json` falhou antes de gerar o manifesto por falta de credencial. Nenhuma configuração ou deployment foi alterado.
- O caminho de autenticação por navegador foi interrompido pela política da ferramenta antes de qualquer navegação/submissão, pois o URL atual não pôde ser determinado com confiança. Próxima ação é a reautenticação segura da CLI, seguida de revalidação dos escopos e deployment estritamente Preview pelo [Plano 13](13-fechamento-go-mvp.md).
