# Ativar o Auth Hook do Supabase

## Estado operacional atualizado — 9 de dezembro de 2026

O hook já está selecionado no Auth Hosted de `hvekgzxuciyewtybwads` pela configuração `pg-functions://postgres/public/observatorio_custom_access_token_hook`. A CLI confirmou o estado por diff sem diferenças depois do push. A chamada direta ao hook pelo papel comum foi negada, como esperado; `supabase_auth_admin` tem `EXECUTE` e as permissões de leitura exigidas.

O cadastro e a confirmação de e-mail estão habilitados. O site padrão é `https://observatorio-go.vercel.app`, com redirects para os callbacks de cadastro e OAuth nesse host, deployments Preview desta equipe e `localhost:3000`. TOTP continua habilitado para admins. As Edge Functions `recuperar-totp`, `excluir-conta` e `convidar-admin` estão implantadas com verificação JWT ativa; chamadas anônimas às três retornaram `401`.

Google OAuth e validação de login hospedado permanecem pendentes: ainda faltam as credenciais OAuth do Google e uma caixa de e-mail de teste controlada; para envio a clientes, configurar SMTP transacional em Authentication → SMTP Settings. A automação de desafio/bloqueio também permanece pendente até definir `limite_solicitacoes_por_minuto`; não habilitar com limite indefinido. Vercel Production já aponta para o Supabase `hvekg`, mas o deployment publicado ainda contém a trava antiga da home. O checkout local foi validado sem login em `/`, `/problemas`, `/dados`, `/municipios` e `/api/saude`; o banner some no site publicado após o próximo deployment. Consulte [a linha de base remota atualizada](./linha-base-remota-2026-12-03.md) antes de novos passos.

As migrações `db/030_identidade_clientes.sql` e `db/032_papeis_acesso_convites.sql` instalam a função `public.observatorio_custom_access_token_hook(jsonb)` e concedem as permissões de execução para `supabase_auth_admin`. No Supabase Hosted, a seleção do **Custom Access Token Hook** é uma etapa separada em **Authentication → Hooks**, feita por projeto. A migração SQL sozinha não seleciona o hook.

## Estado atual — 8 de dezembro de 2026

As sete migrations `20261208200000`–`20261208200600` foram aplicadas ao projeto autorizado `hvekgzxuciyewtybwads`; `migration list` confirmou todas. Consultas read-only verificaram que `supabase_auth_admin` pode chamar o hook e as duas funções auxiliares de convite, enquanto `anon` e `authenticated` não podem chamar o hook. Nenhuma configuração do Auth foi alterada durante esse trabalho. A seleção do hook continua pendente e deve ser feita separadamente, depois de revisar os fluxos de login e a capacidade de reversão.

O repositório agora inclui `supabase/config.jsonc` para desenvolvimento local e migrations versionadas, geradas a partir de `db/028`–`db/034`. O arquivo local habilita o hook, mas isso não altera o Supabase Hosted. PGlite testa a função no banco; configuração e emissão reais só são verificadas no projeto remoto autorizado após as migrations.

## Preparação e ativação

1. Confirme a referência no Dashboard Supabase. A Vercel associa **Preview** a `hvekgzxuciyewtybwads`; o Supabase classifica esse projeto como `production`. O responsável autorizou migrations nesse alvo. A autorização não inclui limpeza dos dados, alteração de Vercel Production nem publicação. [Linha de base remota](./linha-base-remota-2026-12-03.md)
2. As migrations já estão aplicadas no alvo autorizado. Antes de qualquer nova migration, confira o alvo e `npx supabase migration list --remote=hvekgzxuciyewtybwads`; preserve as 14 contas Auth, 3 admins e 1.903 relatos preexistentes. O proprietário fará qualquer limpeza ao final. Não use `db reset`, seed ou ferramentas de limpeza. `db push --dry-run` falhou na conexão direta (`28P01`); o CLI autenticado aplicou as sete versões com `migration up` sem senha adicional.
3. Registre o estado atual do Custom Access Token Hook: habilitado ou desabilitado, tipo e função selecionada. Se houver outro hook, determine suas dependências antes de substituí-lo. Não copie tokens, chaves, segredos, URLs com credenciais ou payloads completos para o registro.
4. Confirme que migrations `028`–`034` foram aplicadas e que a função, assinatura, grants e permissões das tabelas acessadas estão presentes. Se o SQL estiver ausente, divergente ou incompleto, pare antes de selecionar o hook.
5. A seleção do hook no Dashboard é uma operação Hosted separada. Não ativar automaticamente no projeto remoto; solicitar autorização após mostrar o estado atual e confirmar a disponibilidade da função. [Documentação do Supabase sobre o Custom Access Token Hook](https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook)

## Preflight do callback de cadastro

No projeto autorizado, compare o host do deployment com **Authentication → URL Configuration → Redirect URLs**. A lista deve permitir `https://<host-exato>/auth/confirmar-cadastro` com o destino interno `next` usado pelo aplicativo. Confira que o template **Confirm signup** preserva esse redirecionamento e leva ao host correto. Depois de confirmar o e-mail, a jornada solicita novo login por senha. O callback genérico `/auth/callback` continua atendendo OAuth, convites e recuperação. Não registre o link do e-mail com o token. Não altere o escopo da Vercel Production sem autorização separada.

## Configurar Google OAuth

Google OAuth está desativado no estado remoto observado. Para habilitá-lo, o responsável deve criar um cliente OAuth do tipo Web no Google Cloud, cadastrar o callback exibido pelo Supabase (`https://hvekgzxuciyewtybwads.supabase.co/auth/v1/callback`) como URI de redirecionamento autorizado e inserir Client ID e Client Secret em **Supabase → Authentication → Providers → Google**. Fazer isso diretamente no Dashboard, sem enviar os valores por chat nem salvá-los no repositório. Em seguida, incluir os hosts exatos usados no teste em **Authentication → URL Configuration → Redirect URLs**. Google permanece pendente até essa configuração; não habilitar usando credenciais de exemplo.

## Verificar a emissão de tokens

Use o cliente do projeto autorizado com contas sintéticas e novas sessões. Em ambiente controlado, inspecione somente a claim `observatorio_auth_method` de cada JWT emitido e confirme que `session_id` se mantém após a renovação. Registre os resultados como valores da claim e confirmação de sessão estável, sem gravar JWTs, IDs de sessão ou refresh tokens.

| Fluxo | No login | Após renovar a sessão |
|---|---|---|
| E-mail e senha | `observatorio_auth_method: "password"` | `observatorio_auth_method: "password"` |
| Google OAuth | `observatorio_auth_method: "oauth"` | `observatorio_auth_method: "oauth"` |

Quando a conta sintética tiver as duas identidades vinculadas, repita cada acesso em uma nova sessão e confirme que cada token mantém a claim do método usado naquele login. Confirme também os efeitos na publicação: Google funciona sem telefone, enquanto senha exige a confirmação do endereço atual e um telefone único. Repita as verificações depois do refresh.

Se a claim estiver ausente ou for inesperada, a publicação fica bloqueada no banco. O aplicativo não deduz o método pelo provedor da conta. As regras administrativas de sessão e fator continuam sendo verificadas separadamente. Uma falha do próprio hook pode impedir login ou renovação para usuários existentes, então qualquer erro de emissão ou divergência de claim interrompe o rollout.

## Reverter se Auth falhar

1. Capture apenas horário, ambiente e código ou classe do erro. Confira novamente a referência do projeto.
2. Dentro da janela de reversão autorizada, restaure o hook anterior em **Authentication → Hooks**. Se antes estava desativado, desative o novo hook. Preserve a função SQL e os grants para diagnóstico. Uma reversão SQL exige sua própria autorização.
3. Confirme que login e renovação voltaram ao comportamento anterior com contas sintéticas. Ao desativar o hook, tokens novos ou renovados podem sair sem a claim do Observatório e a publicação permanecer bloqueada. JWTs emitidos antes da reversão podem permanecer válidos até a expiração ou revogação. Registre o resultado e mantenha o rollout interrompido enquanto houver falhas.
