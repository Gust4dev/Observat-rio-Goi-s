# Linha de base remota — identidade e segurança

## Estado operacional atualizado — 9 de dezembro de 2026

Esta seção substitui os status anteriores deste registro quando houver conflito. O responsável reafirmou `hvekgzxuciyewtybwads` como alvo de trabalho direto, apesar de ser o projeto associado ao escopo Vercel Preview. A classificação Supabase é `production`. Não houve limpeza nem alteração de contas, admins ou relatos existentes; o responsável fará a limpeza posteriormente.

Configuração Auth aplicada por `npx supabase config push` ao `hvekg`:

- Cadastro habilitado (`auth.enable_signup=true`). Confirmação de e-mail permanece habilitada; confirmação por SMS também permanece como encontrada.
- Custom Access Token Hook habilitado em `pg-functions://postgres/public/observatorio_custom_access_token_hook`.
- TOTP permanece habilitado no Supabase para os fluxos administrativos definidos no produto.
- `site_url` agora é `https://observatorio-go.vercel.app`; redirects permitidos incluem somente os callbacks de autenticação do alias principal, callbacks do domínio de deployments Vercel desta equipe e `localhost:3000` para desenvolvimento.
- O `config diff` posterior não encontrou diferenças gerenciadas. O `config push` também enviou `auth.password_requirements` vazio, proveniente do arquivo de configuração temporário; a CLI não reportou o valor remoto anterior (`null`). Rever a política de senha antes do lançamento para confirmar que o padrão remoto atende ao requisito aprovado.

As três Edge Functions locais (`recuperar-totp`, `excluir-conta`, `convidar-admin`) foram implantadas sem `--prune`, estão `ACTIVE` e com `verify_jwt=true`. Uma chamada POST sem autenticação para cada uma retornou `401`. Nenhuma função foi invocada com identidade de usuário.

Consulta read-only após as operações: 14 usuários Auth, 3 admins ativos, 1.903 relatos e 14 fatores MFA existentes. A tentativa de executar o hook como papel comum foi negada (`permission denied`), confirmando que ele não está disponível a clientes; `supabase_auth_admin` tem o privilégio necessário. Nenhum registro existente foi lido individualmente ou alterado.

Pendente para um fluxo hospedado de ponta a ponta: Google OAuth ainda não tem Client ID/Secret; o responsável deve inseri-los em Authentication → Providers → Google sem compartilhar os valores no chat ou repositório. E-mail de confirmação depende de um SMTP transacional; o SMTP padrão do Supabase só envia para membros da organização e tem limite baixo. Não foram criadas contas de teste. A configuração de bloqueio automático por volume segue desativada porque `limite_solicitacoes_por_minuto` está `NULL`; a regra de três episódios/15 minutos e bloqueio de 24 horas só será efetiva depois de definir esse limite.

A causa do aviso da captura foi a trava adicionada no commit `30c817c`: em Production, a home e `/municipios` exigiam `SUPABASE_PRODUCTION_PROJECT_REF` e `SUPABASE_PRODUCTION_DATA_APPROVED`. Essa trava foi removida do checkout atual. Com o `.env.local` alinhado à chave publicável, `npm run build` passou; o servidor local respondeu `200` em `/`, `/problemas`, `/dados`, `/municipios` e `/api/saude`, sem mostrar o aviso nem exigir login. A chave publicável do `hvekg` consultou as views públicas sem autenticação e contou 1.774 relatos publicados.

As variáveis de Production da Vercel `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` foram atualizadas com os valores públicos do `hvekg`; `NEXT_PUBLIC_SITE_URL` permanece em `observatorio-go.vercel.app`. Uma leitura de volta confirmou os hosts do Supabase e do site, sem imprimir a chave. O último deployment publicado ainda é o commit `f10904af`, que contém a trava antiga e mantém um snapshot anterior do ambiente. Portanto o banner continuará no site até o próximo deployment, depois da publicação do checkout atual. O projeto Supabase `acxcqtknxjiwopdtjxoc` continua INACTIVE; a Production Vercel agora está preparada para usar `hvekg` no próximo deployment.

**Consulta:** 3 de dezembro de 2026, somente leitura  
**Projeto Vercel:** `observatorio-go`, equipe `mercurygestoria-9113s-projects`
**Fontes:** Vercel CLI e Supabase CLI/REST autorizados. Nenhum valor de segredo foi registrado.

## Decisão posterior e status de migrations — 8 de dezembro de 2026

O responsável escolheu explicitamente `hvekgzxuciyewtybwads` como alvo para aplicar as migrations, apesar de o Supabase classificá-lo como `production` e a Vercel associá-lo ao escopo Preview. Essa decisão autoriza as migrations desse projeto e os testes com fixtures sintéticas; **não** autoriza apagar ou modificar contas/relatos preexistentes, limpar o projeto, alterar Vercel Production, mudar variáveis de ambiente, selecionar o Auth Hook, criar contas Dev ou publicar. O responsável fará a limpeza por conta própria ao final.

Antes das migrations, o manifesto local `supabase/migrations` foi sincronizado e sua paridade com `db/028`–`db/034` foi confirmada para sete arquivos. `npx supabase migration list --remote=hvekgzxuciyewtybwads` mostrou zero versões remotas. `npx supabase db push --dry-run --remote=hvekgzxuciyewtybwads --yes` não conseguiu comparar o plano porque a conexão direta falhou com SQLSTATE `28P01` para o usuário temporário `cli_login_postgres`; nenhuma escrita ocorreu nessa tentativa. Depois da sequência local de validações, o responsável reafirmou que a sessão autenticada `npx supabase` bastava e autorizou aplicar as migrations. `npx supabase migration up --remote=hvekgzxuciyewtybwads --yes` aplicou as sete versões `20261208200000`–`20261208200600`; nova `migration list` confirmou as sete versões remotas. Consultas SQL read-only posteriores confirmaram 14 usuários Auth, 3 admins ativos e 1.903 relatos, sem variação das contagens observadas antes. Nenhuma limpeza, seed ou edição de registro preexistente foi executada. Não executar `db reset`, `--include-seed` nem scripts de limpeza. A tabela `tokens_gestao` e seus dados permanecem preservados, ainda que o acesso tenha sido revogado.

Verificação adicional após a aplicação: os 3 admins ativos continuam todos no papel `moderador`; nenhuma outra conta administrativa foi criada. `npx supabase functions list --remote=hvekgzxuciyewtybwads` retornou lista vazia, portanto as Edge Functions deste checkout ainda não estão implantadas no projeto. O Custom Access Token Hook e seus grants existem no banco; a configuração Auth não foi alterada por este trabalho e o hook não foi selecionado.

Para fluxos Auth hospedados, usar exclusivamente contas sintéticas novas e preservar as 14 contas Auth, 3 admins ativos e 1.903 relatos já observados. Google OAuth segue desativado e depende de configuração de Client ID/Secret pelo responsável no Dashboard Supabase. A escalada automática de abuso segue pendente, com limiar `NULL`; nenhum desafio/bloqueio automático será habilitado enquanto o limiar não for aprovado.

Vercel Production permanece aberto, sem alterações ou publicação. A build da Vercel ocorre automaticamente após commit no GitHub; nenhum commit ou push está autorizado nesta rodada.

Preflight somente leitura em 2026-12-08: Vercel team `mercurygestoria-9113s-projects`, projeto `observatorio-go` (`prj_5c7PyLdrz6B3gPX4rN7oPUS1GN28`), branch de produção `main`; deployment Production atual `dpl_75rj6jMy6LYskAH5g3PrRaq9U25J` está READY. O CLI listou somente os nomes `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `NEXT_PUBLIC_SUPABASE_URL` no escopo Production; nenhum valor foi salvo ou alterado. O projeto Supabase correspondente `acxcqtknxjiwopdtjxoc` está `INACTIVE`; `migration list` falhou por limitação IPv6 da rede e `db query --read-only` retornou “Database is possibly not accessible at the moment”. Não há confirmação atual das migrations nem do número de admins desse alvo, então o preflight desse Supabase Production continua incompleto.

## Reconsulta somente leitura — 7 de dezembro de 2026

O Supabase CLI listou novamente os mesmos cinco projetos. As referências associadas à Vercel continuam sendo `acxcqtknxjiwopdtjxoc` (Production) e `hvekgzxuciyewtybwads` (escopo Vercel Preview, mas projeto Supabase classificado como `production`). Não foi identificado um projeto de teste isolado.

Consultas SQL `--read-only` confirmaram, sem ler conteúdo de contas ou relatos:

| Projeto | Usuários Auth | Administradores ativos | Histórico de migrations | Hook de token | Tabelas novas |
|---|---:|---:|---|---|---|
| `acxcqtknxjiwopdtjxoc` | 0 | 0 | Ausente | Função ausente | `perfis_clientes` e `admin_convites` ausentes |
| `hvekgzxuciyewtybwads` | 14 | 3 | Ausente | Função ausente | `perfis_clientes` e `admin_convites` ausentes |

O Vercel CLI 68.7.0 confirmou apenas os nomes e escopos: Production tem `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `NEXT_PUBLIC_SUPABASE_URL`; Preview tem as duas variáveis Supabase. Nenhum valor foi registrado. O endpoint público de Auth do projeto Preview confirmou cadastro desativado, e-mail habilitado, Google desativado e confirmação automática de e-mail desativada. A consulta equivalente de Production respondeu HTTP 540, então os valores de Auth desse projeto não foram revalidados nesta data.

Esta reconsulta não alterou nenhum projeto. O alvo isolado de Auth não está confirmado.

Atualização adicional em 2026-12-07: `vercel ls observatorio-go --environment production --status READY --limit 1` identificou como deployment Production atual `dpl_75rj6jMy6LYskAH5g3PrRaq9U25J`, vindo da branch `main` no commit `f10904af394d4e09001e7e6067a21fd99e288d79`. A lista continua somente leitura e não inclui valores de ambiente. A tentativa explícita de repetir a consulta SQL no projeto Production retornou `Database is possibly not accessible at the moment`; `supabase migration list --remote=<ref>` também não conseguiu abrir conexão direta por limitação IPv6 desta rede. Portanto, counts, Auth settings e estado de migrations desta baseline eram a última observação disponível até a reconsulta abaixo. Nenhuma escrita foi tentada.

Reconsulta seguinte em 2026-12-07, com `npx supabase projects list` e `npx supabase` em referências explícitas: `hvekgzxuciyewtybwads` (`Observatorio-Goias`) segue `ACTIVE_HEALTHY`; `acxcqtknxjiwopdtjxoc` (`Observatorio-Goias-Production`) aparece `INACTIVE`. A consulta `db query --remote=hvekgzxuciyewtybwads --read-only` observou 14 usuários Auth, 3 administradores ativos, 1.903 relatos (145 `gerado=false`), ausência da tabela de histórico de migrations, do hook, de `perfis_clientes` e de `admin_convites`. `supabase migration list --remote=hvekgzxuciyewtybwads` retornou uma lista vazia. Uma consulta read-only ao projeto `acxc...` continua indisponível. O endpoint público de Auth, sem chave de API, respondeu HTTP 401; por isso, as opções Auth seguem baseadas na consulta autenticada anterior e não foram revalidadas agora. Nenhum projeto foi alterado.

Reconsulta autenticada de Auth, usando a chave publishable apenas em memória e sem imprimi-la: signup desativado, provedor e-mail habilitado, Google desabilitado, auto-confirmação de e-mail desabilitada, session timebox e inactivity timeout sem limite. Contagens agregadas adicionais no `hvekg...`: os 3 admins ativos têm papel `moderador`; há 14 identidades `email` e nenhuma outra identidade; os relatos se dividem em 1.758 `gerado=true` e 145 `gerado=false`. Isso não identifica se os registros são fictícios nem autoriza apagá-los. O responsável autorizou usar o “Supa normal”; por correspondência de nome, foi interpretado como `hvekg...`, que o Supabase classifica como `production`. A limpeza integral permanece sem execução até confirmar o escopo após apresentar essas contagens.

## Projetos e escopos

| Escopo Vercel | Projeto Supabase | Referência | Variáveis Vercel visíveis por nome | Auth observado |
|---|---|---|---|---|
| Production | Observatorio-Goias-Production | `acxcqtknxjiwopdtjxoc` | `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL` | cadastro desativado; confirmação automática de e-mail desativada; Google desativado; e-mail habilitado; duração/inatividade de sessão não foram consultadas |
| Preview | Observatorio-Goias | `hvekgzxuciyewtybwads` | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL` | cadastro desativado; confirmação automática de e-mail desativada; Google desativado; e-mail habilitado; duração/inatividade de sessão não foram consultadas |

**Distinção de ambientes:** `Preview` acima é o escopo da Vercel. A consulta atual `npx supabase db query --remote=hvekgzxuciyewtybwads --read-only` identifica `Observatorio-Goias` como ambiente `production` do Supabase. Portanto, esse projeto não é uma branch/projeto Supabase isolado de não produção e não serve como alvo presumido para os testes de autenticação. O CLI lista outros projetos, inclusive inativos e sem associação demonstrada ao Observatório; nenhum foi escolhido por inferência. Até confirmar um projeto Supabase isolado, a meta de fluxos Auth não tem alvo aprovado.

Foram listados cinco projetos Supabase no contexto da CLI. Só os dois projetos acima foram associados aos escopos Vercel do Observatório. Não usar os demais como alvo presumido.

Inventário adicional retornado pela CLI em 2026-12-03, sem inferir vínculo com o Observatório:

| Referência | Nome na CLI | Estado | Associação confirmada |
|---|---|---|---|
| `yzbbbuhrrqxjaihaskpm` | Projeto pessoal Mercury | Inativo | Nenhuma |
| `hvekgzxuciyewtybwads` | Observatorio-Goias | Ativo/saudável; ambiente Supabase `production` | Vercel Preview |
| `acxcqtknxjiwopdtjxoc` | Observatorio-Goias-Production | Ativo/saudável | Vercel Production |
| `rocebqrdbvrucxyzbien` | Projeto pessoal Mercury | Inativo | Nenhuma |
| `kacuaobizoejsbizfubc` | Projeto pessoal Mercury | Ativo/saudável | Nenhuma |

Os três projetos sem associação confirmada não foram consultados nem escolhidos como alvo. O status ativo, sozinho, não os torna projetos de teste.

## Migrações e estado observado

`supabase migration list` não apresentou histórico remoto nos dois projetos; a tabela `supabase_migrations.schema_migrations` também não existe. Portanto, o número de arquivos locais não prova quais migrações foram aplicadas. A referência abaixo é o estado observado por objetos, políticas, funções e ACLs.

### Production

- Usuários Auth: 0. Administradores ativos: 0.
- `public.ocorrencias`: 1.766 registros; 1.758 marcados `gerado=true` e 8 `gerado=false`. O conteúdo não foi lido. Não classificar os oito restantes como sintéticos sem confirmação.
- Contatos privados: 0. Imagens: 0. Respostas: 1.
- Há efeitos compatíveis com `db/028_site_publico.sql`: RLS desligado em `ocorrencias`, função `interno.exige_admin` permissiva, ausência de `public.tokens_gestao`, privilégios anon de SELECT/INSERT/UPDATE/DELETE em `administradores` e `ocorrencias`, e EXECUTE anon em RPCs `admin_*`.
- Na reconsulta de 2026-12-03, não existe histórico de migrations, `observatorio_custom_access_token_hook(jsonb)`, `perfis_clientes`, `admin_convites` ou `interno.admin_seguranca`. RLS em `ocorrencias` continua desligado e `anon` continua com INSERT. As migrations locais 030–033 ainda não estão presentes nesse banco.
- O arquivo 028 cria política ampla `FOR ALL` em buckets de Storage. `imagens-publicas` é público; `imagens-quarentena` é privado. A contagem observada de objetos é zero.

**Conclusão operacional histórica:** o projeto Production `acxc…` não foi alterado. Tratar como potencialmente contendo dados reais até classificar os oito registros não sintéticos. A autorização posterior para migrations foi dada somente para `hvekg…`; não cobre este projeto.

### Preview

- Usuários Auth: 14. Administradores ativos: 3. Identidades e endereços não foram consultados.
- Relatos: 1.903; 1.758 marcados `gerado=true` e 145 `gerado=false`; respostas: 13; contatos privados e imagens: 0. O conteúdo dos 145 relatos não foi lido nem classificado.
- RLS está ativo; anon não tem DML amplo nas tabelas inspecionadas e não executa todas as RPCs administrativas.
- `interno.eh_admin` ainda exige `aal2`; `public.tokens_gestao` existe.
- Google e cadastro estão desativados na configuração atual observada.
- Na reconsulta de 2026-12-03, o histórico de migrations, o hook Postgres, `perfis_clientes`, `admin_convites` e `interno.admin_seguranca` não existem. `anon` não tem INSERT em `ocorrencias`.

O projeto `hvekgzxuciyewtybwads` contém estado preexistente e é o ambiente `production` do Supabase, apesar de receber deployments do escopo Preview da Vercel. Não aplicar migrations nem habilitar Auth para usá-lo como laboratório. Testes sintéticos não devem usar nem apagar esses registros.

## Comportamento de identidade: quatro situações

Comportamento documentado pelo Supabase para vinculação automática: identidades com mesmo e-mail verificado são associadas à mesma conta; durante esse vínculo uma identidade não confirmada pode ser removida. `auth.users` representa a conta vinculada, enquanto as identidades representam provedores. O método precisa ser apurado pela sessão/claims, não pela lista de provedores da conta.

| Situação | Resultado esperado pela documentação | Regra do produto |
|---|---|---|
| Senha criada, e-mail ainda não confirmado; depois login Google com o mesmo endereço | O Supabase pode remover a identidade de senha não confirmada e completar o login/vínculo Google. A pessoa não precisa criar senha para usar Google. | Tratar como uma conta Google. Para voltar a usar senha, entrar com Google, adicionar senha à conta autenticada e confirmar o endereço por e-mail antes de publicar em sessão de senha. |
| Senha criada e e-mail confirmado; depois login Google com o mesmo endereço verificado | Vinculação automática à mesma conta. | Conta única. Google é considerado verificado na sessão Google; uma sessão iniciada por senha continua sujeita ao gate de senha e telefone. |
| Conta criada pelo Google; depois tentativa de criar conta por senha com o mesmo endereço | O Supabase retorna uma resposta indistinguível sem enviar confirmação, para evitar enumeração. Para adicionar senha à conta Google, a pessoa precisa estar autenticada e chamar `updateUser({ password })`; isso não equivale, sozinho, a confirmar e-mail por senha. | A implementação local permite configurar senha em Minha conta e envia um link de confirmação separado. O acesso por senha só libera publicação depois que o hook confirma o endereço atual. Esse fluxo ainda precisa ser exercitado no ambiente Supabase não produtivo. |
| Conta vinculada usa métodos diferentes em logins diferentes/refresh de sessão | As identidades listam métodos ligados à conta, não necessariamente o método desta sessão. Claims `amr` e `session_id` são relevantes; comportamento efetivo deve ser validado em Preview para a configuração final. | Decidir elegibilidade por método da sessão. Não inferir sessão Google a partir do provedor primário, `app_metadata.provider` ou da lista de identidades. |

Os comportamentos de sessão precisam ser exercitados no ambiente não produtivo depois de habilitar Google e cadastro com configuração OAuth válida. OAuth está atualmente desativado nos dois ambientes; esta linha de base não representa um teste de login Google.

## Variáveis de ambiente

A listagem Vercel mostrou somente os nomes e escopos acima, não os valores. O inventário em `docs/seguranca/inventario-variaveis-ambiente-2026-12-03.md` registra os consumidores verificados no runtime, CI, scripts e funções, além das variáveis legadas cuja remoção foi justificada. Nenhum valor secreto foi registrado nem variável remota foi alterada.

## Fontes oficiais consultadas

- [Supabase — Identity Linking](https://supabase.com/docs/guides/auth/identities)
- [Supabase — JWT Fields](https://supabase.com/docs/guides/auth/jwt-fields)
- [Supabase — Sessions](https://supabase.com/docs/guides/auth/sessions)
- [Vercel CLI — Environment Variables](https://vercel.com/docs/cli/env)

## Limites desta evidência

- A inspeção não leu chaves, valores de ambiente, e-mails, nomes ou conteúdo de relatos.
- A contagem e ACL refletem o momento da consulta; confirmar novamente em preflight antes de qualquer operação remota.
- A ausência do histórico de migrations no remoto impede associar com certeza cada objeto a uma migration específica.
- PGlite não substitui a validação de Auth, claims, Storage e concorrência no Supabase não produtivo.

## Tentativa de manifesto Vercel — 2026-12-08

O build Next local, com valores sintéticos, passou; `npm run ci:check-public-bundle` também confirmou que marcadores de chave privilegiada não aparecem no bundle público. `npx vercel@latest build` (CLI 68.9.0) falhou no Windows antes de iniciar, com `EPERM` ao criar symlinks no cache de builders. A repetição num container Linux isolado compilou e criou `.vercel/output`; o CLI tentou renovar a sessão copiada do Windows depois da compilação, então o processo foi encerrado sem autenticar, baixar variáveis ou publicar. O manifesto foi validado diretamente antes disso: 555 caminhos, incluindo 238 symlinks, todos com destino dentro da saída; nenhum caminho de ambiente, fixture, teste ou segredo proibido. O arquivo local `.vercel/deployment-manifest.json` contém esse inventário. Não houve alteração remota/deployment.

O `npx supabase status` local também não reconheceu um projeto iniciado a partir deste checkout: esperava `supabase_db_Observat-rio-Goi-s`, que não existe. Há containers Docker chamados `mercury-internal-test-clone`, mas não foi possível associá-los ao checkout atual; eles não foram usados nem alterados como ambiente de teste.

## Validação local após auditoria de cobertura — 2026-12-08

A sequência final passou nesta ordem: `npm test` (509 testes em 88 arquivos), `npm run db:test`, `npm run typecheck`, `npm run lint`, `npm run build` com valores Supabase sintéticos e `npm run ci:check-public-bundle`. `npm run supabase:migrations:check` confirmou paridade nas sete migrations. O lint mantém um aviso de `<img>` em `src/app/problema/[id]/opengraph-image.tsx`; o build local passou. Os testes de MFA verificam que eventos de ativação, recusa e prova TOTP são registrados sem armazenar o código ou segredo. A cobertura inclui a navegação AdminConsole derivada do catálogo, as seis ações do handler administrativo comum e a negação antecipada nas sete operações de equipe.

## Reconsulta de ambiente e dependências — 2026-12-09

`npx supabase projects list` confirmou `hvekgzxuciyewtybwads` (`Observatorio-Goias`) como `ACTIVE_HEALTHY` e `acxcqtknxjiwopdtjxoc` (`Observatorio-Goias-Production`) como `INACTIVE`. `npx supabase migration list --remote=hvekgzxuciyewtybwads` confirmou as sete migrations locais e remotas com versões iguais (`20261208200000`–`20261208200600`); `npx supabase functions list --remote=...` retornou vazio. A CLI ainda informa ausência de `supabase link` no checkout, mas os comandos com `--remote` consultaram a referência explícita. Nenhuma configuração ou dado remoto foi alterado.

`npm audit --omit=dev` retornou zero vulnerabilidades no conjunto de produção. O audit completo reporta oito vulnerabilidades agregadas no conjunto de desenvolvimento (uma crítica e sete moderadas). `cross-spawn@7.0.6`, usado por `eslint`, tem uma advisory crítica e duas altas; elas são específicas de execução de comandos em Windows e corrigidas em 7.1.1 ([GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh), [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f)). `npm audit fix --dry-run` foi recusado pela política npm `EALLOWREMOTE` ao tentar buscar um pacote; nenhum arquivo de dependência foi alterado. Remediação das dependências de desenvolvimento continua separada desta reconstrução de autenticação.


## Verificações finais locais — 2026-12-08

A matriz HTTP das 13 rotas administrativas de negócio e das exceções `/sessao`, `/fator` e `/sair` passou na sequência local. `npm test`: 520 testes em 88 arquivos; `npm run db:test`: migrations e casos PGlite passaram; `npm run typecheck`: passou; `npm run lint`: zero erros e um aviso `<img>` já listado; `npm run build`: passou com valores Supabase sintéticos; `npm run ci:check-public-bundle`: passou. A primeira execução Vitest revelou apenas defeitos nos fixtures da matriz (UUID inválido e nomes de inventário inconsistentes); eles foram corrigidos e a suíte completa passou na repetição.

`npx supabase config pull --dry-run --remote=hvekgzxuciyewtybwads` retornou código zero. O resultado do CLI foi suprimido para não imprimir credenciais/configuração sensível; a opção `--dry-run` não escreveu configuração. Nenhuma configuração de Auth ou dado remoto foi alterado. Os fluxos hospedados continuam pendentes.
## Preflight parcial da Vercel Production — 2026-12-08

`npx vercel project inspect observatorio-go` confirmou o projeto da equipe `mercurygestoria-9113s-projects`, conectado ao repositório do sistema e com branch Production `main`. `npx vercel env list --project observatorio-go --environment production` mostrou somente os nomes `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `NEXT_PUBLIC_SUPABASE_URL`, em concordância com o inventário; nenhum valor foi registrado. `npx vercel project protection observatorio-go` retornou `ssoProtection: null`; nenhum ajuste de proteção foi feito.

O destino Supabase associado a Vercel Production continua sendo `acxcqtknxjiwopdtjxoc`, cujo estado é `INACTIVE`. Por isso, este preflight não consegue confirmar migrations aplicadas, diff SQL/migrations, contagem atual de administradores nem Auth Hook desse destino. O projeto ativo `hvekgzxuciyewtybwads` é outro alvo, está classificado pelo Supabase como `production`, e não substitui silenciosamente a referência de Production da Vercel. Não houve deployment nem alteração de ambiente.
## Reprodução de concorrência administrativa — 2026-12-09

Na reprodução inicial (antes da correção), PostgreSQL 17 descartável, bind somente em `127.0.0.1:55433`, carregando a cadeia local `db/001`–`db/034` e usando três contas sintéticas: a sessão A chamou `admin_alterar_papel` como Dev e ficou esperando em um lock de linha-alvo. Enquanto A aguardava, a sessão B rebaixou A; antes de liberar o lock, a consulta confirmou a sessão de A revogada em `interno.admin_sessoes`. Ao liberar a linha, A ainda concluiu a alteração de papel. O estado final mostrou A como Moderador, alvo como `consulta_dados` e sessão de A revogada; os dois eventos de auditoria foram gravados.

Isso confirmou a janela TOCTOU em `admin_alterar_papel` e motivou a correção descrita abaixo. A reprodução inicial usou somente container criado para o teste e estado sintético; nenhum container Supabase preexistente ou ambiente remoto foi usado.

### Correção e regressão — 2026-12-09

A migration local `db/035_autorizacao_serializada.sql` agora bloqueia as linhas do administrador que atua e do administrador-alvo em ordem determinística por `user_id`, e revalida sessão, fator e capacidade após adquirir os locks. As RPCs ajustadas cobrem comentário, leitura de contato, convites, cotas, alteração de papel, desativação, listagem da equipe, remoção por falsidade e gestão de fatores. A cópia de `admin_remover_relato_falso` preserva o contrato da migration 032: motivo privado, histórico sem autor exposto, comentários ocultos e notificação na outbox.

O caso anterior em que a checagem antiga prosseguia após a revogação foi corrigido. Em nova reprodução PostgreSQL 17, quando a ação obtém os locks primeiro, `admin_alterar_papel` e `admin_desativar` terminam antes que a revogação consiga confirmar. Nos casos inversos, cada RPC espera a revogação, revalida e falha com `42501`; não altera o papel nem ativa/desativa o alvo. O container descartável `codex-security-race-pg-20261209`, o único criado para a reprodução, foi parado e removido após a validação.

A sequência final local passou nesta ordem após incluir 035: `npm test` (520 testes em 88 arquivos), `npm run db:test` (incluindo `migracao_035_test.sql`), `npm run typecheck`, `npm run lint` (um aviso preexistente de `<img>`), `npm run build` com variáveis Supabase sintéticas e `npm run ci:check-public-bundle`. Naquele ponto da sequência, a migration ainda não tinha sido aplicada; a operação separada e o resultado remoto estão registrados abaixo. Fluxos hospedados Auth/Google permanecem pendentes.

### Aplicação e preflight da migration 035 — 2026-12-09

Após a validação, `npx supabase migration list --remote=hvekgzxuciyewtybwads` confirmou sete versões aplicadas e somente `20261208200700` pendente. O responsável já havia autorizado migrations nesse alvo, classificado pelo Supabase como `production` apesar da associação a Preview na Vercel. `npx supabase migration up --remote=hvekgzxuciyewtybwads --yes` aplicou somente `20261208200700_autorizacao_serializada.sql`; a listagem read-only posterior confirmou as oito versões locais/remotas alinhadas.

Consultas read-only após a aplicação confirmaram o helper `interno.admin_exigir_capacidades_serializadas` como `SECURITY DEFINER`, sem EXECUTE para `anon` ou `authenticated`; `admin_alterar_papel`, `admin_desativar` e `admin_remover_relato_falso` permanecem executáveis por `authenticated` e negadas a `anon`. As contagens remotas continuaram em 14 contas Auth, 3 administradores ativos e 1.903 relatos; `interno.admin_fatores` continua vazio. Nenhum registro foi editado/excluído; nenhum Auth setting, fator, variável da Vercel ou deployment foi alterado.

O preflight Vercel read-only repetido confirmou o projeto `observatorio-go`, branch `main`, e os mesmos três nomes de variáveis Production (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`); nenhum valor foi salvo. O Supabase associado diretamente à Production da Vercel, `acxcqtknxjiwopdtjxoc`, continua `INACTIVE`, portanto migrations/diff/contagem/Auth Hook desse destino ainda não podem ser confirmados. O projeto permaneceu sem alteração de proteção ou deployment.

`npx supabase branches list --remote=hvekgzxuciyewtybwads` retornou uma lista vazia. Entre os projetos da mesma organização Supabase, somente `hvekg…` está ativo; `acxc…` e os outros projetos listados estão inativos. A CLI lista outro projeto ativo (`kacua…`) em uma organização diferente e com nome genérico, sem vínculo demonstrado com o Observatório; não foi consultado nem usado. Não há, portanto, branch Preview nem projeto de teste isolado confirmado para os fluxos Auth.

Revalidação somente leitura posterior: `npx supabase projects list` ainda mostra `hvekg…` `ACTIVE_HEALTHY` e `acxc…` `INACTIVE`. `npx supabase migration list --remote=acxc…` continua sem acesso à conexão direta e retorna `DbConfigIpv6Error` (rede local sem IPv6), deixando migrations e diff desse alvo desconhecidos. O CLI Vercel confirmou novamente os três nomes de variável Production e `project protection` retornou `ssoProtection: null`, `protectionBypass.enabled: false`. `config pull --dry-run` no `hvekg…` terminou com código zero, mas não apresentou os valores de signup, Google ou Auth Hook; não considero essa saída confirmação dos controles Auth. Nenhum valor foi exibido ou gravado e nenhuma configuração mudou.

A documentação oficial de [Supabase Branching](https://supabase.com/docs/guides/deployment/branching) descreve uma opção de ambiente: criar uma branch temporária sem `--with-data`. Por padrão, branches não copiam linhas nem objetos de Storage, mas recebem schema e configuração de Auth/Storage; segredos de OAuth e SMTP são substituídos por placeholders e precisam ser configurados separadamente. A documentação de [uso/custos de Branching](https://supabase.com/docs/guides/platform/manage-your-usage/branching) indica cobrança pelo consumo, sem preço fixo; a referência consultada lista compute Micro a US$ 0,01344/hora. A CLI atual oferece `supabase branches create`, mas criar/deletar uma branch é uma mudança externa e pode gerar custo; nenhuma branch foi criada. Como o Auth do projeto base está desativado para signup/Google, a branch não habilitaria os fluxos automaticamente. Esse caminho aguarda autorização específica e configuração segura de credenciais OAuth na própria branch, se Google for testado.

### Resultado atual e pendências remotas

A implementação local da camada de identidade, autorização, autoria privada, moderação, abuso e interfaces passou as verificações locais. A migration 035 foi aplicada no alvo hvekg autorizado. Seguem pendentes os fluxos reais de Auth/Google e o projeto Supabase de Production da Vercel (inativo). Não foram habilitados signup, Google, Auth Hook ou Edge Functions; nenhuma conta Dev foi criada; nenhuma publicação ocorreu.
