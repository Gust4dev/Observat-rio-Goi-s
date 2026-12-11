# Runbook — migração e rotação das chaves Supabase

> Referência histórica da migração de chaves. Para os consumidores e escopos da reconstrução de identidade, consulte o [inventário de variáveis atual](../../seguranca/inventario-variaveis-ambiente-2026-12-03.md). As instruções abaixo descrevem a configuração anterior.

**Estado:** procedimento documental; nenhuma chave, variável remota ou implantação foi alterada ao escrever este runbook. A configuração e a rotação reais em staging e produção continuam pendentes de acesso institucional e autorização específica.

Este procedimento operacional detalha a configuração geral da [seção de ambientes e segredos do desenho geral](../../desenho-geral.md) e segue os princípios de [privacidade e segurança](../../privacidade-e-seguranca.md).

**Objetivo:** migrar consumidores da aplicação dos aliases JWT legados para `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY`, validar cada ambiente isoladamente e só depois desativar/retirar as chaves legadas.

**Fora do escopo:** alteração de Auth, criação de usuários, convites, mudanças de banco, migração de dados e deploy automatizado por este roteiro. Escritas usadas como validação exigem plano separado com fixture descartável e limpeza definida.

## Inventário do código atual

O helper [`src/lib/supabase-keys.mjs`](../../../src/lib/supabase-keys.mjs) seleciona primeiro as variáveis novas e mantém compatibilidade temporária com `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`. Portanto, alias ainda configurado em um ambiente pode ser usado se a variável nova correspondente estiver ausente.

| Variável | Escopo e consumidores atuais |
|---|---|
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Chave pública, baixa permissão sujeita a grants/RLS. Usada por `src/lib/dados/rest.ts`, `src/lib/registro/http.ts` e `src/app/api/saude/route.ts`; também identifica chamadas autenticadas do usuário em `src/lib/admin/auth/http.ts`, `src/lib/admin/handlers/http.ts` e `src/app/api/admin/imagem/route.ts`. Scripts de contrato/inspeção e partes de ferramentas staging também a usam: `scripts/contrato-staging.mjs`, `scripts/invasao-staging.mjs`, `scripts/e2e-admin-staging.mjs`, `scripts/criar-superadmin.mjs`, `scripts/testar-fotos-staging.mjs` e `scripts/lib/admin-ficticio.mjs`. Pode aparecer no bundle público; isso é esperado. |
| `SUPABASE_SECRET_KEY` | Chave elevada exclusivamente server-side, equivalente ao papel privilegiado `service_role` e capaz de ignorar RLS. Usada por `src/lib/registro/servidor.ts`, `src/lib/registro/participacao.ts`, `src/lib/registro/limpeza-imagens.mjs`, `src/app/api/imagem/route.ts`, `src/app/api/admin/imagem/route.ts`, `src/app/api/cron/limpar-quarentena/route.ts`, pelos caminhos privilegiados de `src/lib/admin/auth/http.ts` e `src/lib/admin/handlers/http.ts`, e por scripts de bootstrap, E2E, fotos e limpeza (`scripts/criar-superadmin.mjs`, `scripts/e2e-admin-staging.mjs`, `scripts/testar-fotos-staging.mjs`, `scripts/lib/admin-ficticio.mjs`, `scripts/lib/fotos-staging.mjs`, `scripts/limpar-quarentena.mjs`). Nunca deve ser exposta ao cliente, bundle, repositório ou log. |

`NEXT_PUBLIC_SUPABASE_URL` é o endpoint do projeto e acompanha as chaves nos consumidores. A lista acima é o inventário observado no checkout deste runbook; antes de cada ciclo, refaça uma busca por `resolveSupabaseKeys`, `supabaseApiHeaders` e pelos quatro nomes de variável para identificar novos consumidores em código, scripts, tarefas, CI e hospedagem.

### Headers e identidade administrativa

- Com chaves novas, envie `apikey: sb_publishable_...` ou `apikey: sb_secret_...`. As chaves `sb_*` não são JWTs e não devem ser enviadas como `Authorization: Bearer`.
- Em uma chamada administrativa que atua em nome do operador, mantenha `Authorization: Bearer <JWT de acesso do usuário>` junto com a chave publishable em `apikey`. A sessão deve continuar validada pelo Supabase Auth e pelo gate da aplicação em `aal2`; a publishable key identifica o projeto, não substitui a identidade nem a autorização do usuário.
- Em chamadas privilegiadas server-side, `sb_secret_*` vai somente em `apikey`. O backend só pode usá-la depois de executar as verificações da aplicação necessárias; não substitua o JWT AAL2 do usuário por uma secret key nem envie a secret key como Bearer.
- O helper atual preserva o JWT fornecido pelo usuário em `Authorization` e só envia uma API key em Bearer no caminho transitório de chaves JWT legadas. Não introduza esse comportamento para chaves `sb_*`.

## Pré-condições comuns

1. Corrija a origem de qualquer exposição suspeita antes da rotação; preserve evidências em canal institucional restrito. Não copie valores de chave para este runbook, tickets, chat, terminal compartilhado ou logs.
2. O responsável confirma autorização, ambiente, project ref exato e deployment alvo. Não derive o ref de produção a partir do staging nem use a chave de um ambiente em outro.
3. Mantenha acesso ao ambiente de hospedagem e ao Dashboard do projeto Supabase correspondente. Configure valores diretamente no gerenciador de segredos da hospedagem; em desenvolvimento local, mantenha-os somente em arquivo ignorado e protegido, nunca no `.env.example`.
4. O `.env.example` documenta os nomes novos e os aliases somente como compatibilidade temporária. A CI usa marcadores dummy; `SUPABASE_SERVICE_ROLE_KEY` aparece nela somente como marcador legado do scanner de bundle, não como segredo real. Não substitua esses dummies por credenciais de ambiente.
5. Faça primeiro staging. Produção é uma execução separada, com nova confirmação de ref, autorização e janela operacional, após staging aceito.

## Ciclo de migração — staging

1. **Confirmar o alvo.** No Dashboard e no ambiente de hospedagem, confirme que ambos apontam ao mesmo projeto de staging e ao deployment staging/preview correto. A referência registrada para este projeto é `hvekgzxuciyewtybwads`; revalide-a no momento da operação. Não abra nem altere produção nesta etapa.
2. **Preparar as chaves novas.** Em `Settings → API Keys` do projeto staging, selecione/crie a publishable key e a secret key novas. Guarde-as no cofre/gerenciador de segredos. Configure no ambiente staging `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY`; mantenha a URL de staging e os demais valores próprios desse ambiente. Não coloque `SUPABASE_SECRET_KEY` sob um nome `NEXT_PUBLIC_*`.
3. **Implantar com as variáveis novas.** Faça o deploy de staging pelo fluxo normal aprovado. O helper dá precedência às variáveis novas, então a implantação já deve selecionar essas chaves mesmo enquanto aliases antigos ainda existirem.
4. **Validar antes de retirar as chaves legadas.** Confirme que o deployment esperado está ativo; use a rota de saúde e operações de leitura previamente aprovadas para cobrir os caminhos publishable e server-side secret. Para fluxos administrativos, verifique uma operação não mutável com sessão válida AAL2 e confirme que o JWT do usuário continua no cabeçalho `Authorization`. Consulte os indicadores de uso das chaves no Dashboard quando disponíveis. Se não existir operação segura e não mutável que alcance um consumidor secret, registre a lacuna e abra um plano de validação próprio; não crie dados neste ciclo.
5. **Provar que o runtime não depende dos aliases.** Revise as ocorrências dos nomes antigos no código, scripts, jobs, CI e configurações de hospedagem. No deployment staging, confirme que as duas variáveis novas estão configuradas e que os aliases `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` foram removidos do ambiente de runtime. Faça um novo deploy sem esses aliases e repita as validações não mutáveis. As referências residuais no fallback de `resolveSupabaseKeys`, testes, documentação e marcador dummy da CI devem ser identificadas explicitamente; o marcador dummy da CI não é consumidor de credencial real. Se uma referência de runtime ainda precisar do alias, não avance.
6. **Confirmar ausência de uso legado.** Verifique no Dashboard, incluindo indicadores de último uso quando disponíveis, que os consumidores ativos passaram às chaves novas. Investigue qualquer uso legado, incluindo scripts operacionais, jobs, deployments antigos ainda acessíveis e ambientes locais de operadores. Sem evidência suficiente de que nenhum consumidor depende das chaves legadas, mantenha-as apenas se não estiverem comprometidas e interrompa a desativação planejada; escale uma chave possivelmente exposta conforme a seção de recuperação.
7. **Retirar a chave legada do staging.** Só após as etapas anteriores e autorização específica, desative as chaves JWT legadas `anon`/`service_role` em `Settings → API Keys`. A desativação das chaves legadas é distinta da criação das `sb_*`. Se a `service_role` legada for considerada comprometida, a orientação Supabase também requer avaliar e revogar o segredo JWT legado; essa operação pode afetar qualquer consumidor que ainda confie nele e precisa de procedimento e autorização próprios para chaves de assinatura JWT.
8. **Fechar staging.** Faça uma validação pós-retirada sem escrita, registre os resultados sem valores secretos e só marque o ambiente concluído quando a aplicação, os jobs e os caminhos administrativos esperados funcionarem com as chaves novas.

## Ciclo separado — produção

Comece somente depois do staging validado e com autorização específica para produção. Repita todas as etapas acima usando o ref de produção confirmado pelo responsável e as chaves/variáveis próprias de produção. Configure as variáveis, implante, valide, remova os aliases do runtime, implante novamente, confirme ausência de consumidores legados e só então desative as chaves antigas. Não reutilize chaves staging. Planeje a janela e monitore disponibilidade; não use o sucesso do staging como evidência de que a produção está pronta.

## Recuperação em caso de falha

- **Antes de retirar as chaves antigas:** corrija a variável ou o consumidor com uma chave `sb_*` nova, reimplante e repita a validação. Se for necessário reverter o artefato, mantenha no ambiente somente credenciais novas válidas e compatíveis com esse artefato; não volte a configurar aliases antigos se a chave correspondente estiver marcada como possivelmente exposta.
- **Depois de desativar uma chave legada:** não a reative para recuperar disponibilidade. Identifique o consumidor que falhou, emita/configure uma chave `sb_*` substituta do tipo correto e implante a correção. Trate indisponibilidade temporária como incidente operacional, preservando a revogação da chave comprometida.
- **Falha de uma secret `sb_*`:** crie uma secret key substituta, atualize somente os ambientes e componentes autorizados, implante e valide. Exclua a secret antiga somente após confirmar que nenhum consumidor ainda a usa; a exclusão é irreversível. Se ela estiver sendo usada ativamente por terceiro, siga resposta a incidente e revogue sem aguardar a janela normal, aceitando que consumidores não migrados falhem.
- **Falha em operação administrativa após migração:** confirme separadamente `apikey` (publishable do projeto) e `Authorization` (JWT de usuário atual, AAL2). Não “corrija” enviando a secret key como Bearer nem removendo o gate AAL2.
- **Segredo JWT de assinatura legado:** não confunda sua rotação/revogação com a desativação das API keys. Se o segredo de assinatura estiver comprometido, siga o guia de signing keys do Supabase e avalie expiração de JWTs, verificadores e impacto de sessões. Não reverta para um segredo marcado como comprometido.

## Evidências para o operador

Registre, para cada ambiente, somente:

- staging ou produção, project ref confirmado e horário com fuso;
- função institucional do operador, sem nome, e autorização/janela de mudança;
- nomes das variáveis configuradas (ou removidas), sem valores;
- ID do deployment/commit e estado ativo;
- resultado e horário das verificações não mutáveis, sem corpo de resposta que contenha dados, JWTs ou segredos;
- resultado da revisão de consumidores: aliases ausentes do runtime e referências restantes classificadas como fallback/teste/documentação;
- evidência do Dashboard de que chaves legadas não têm uso recente/consumidor conhecido e estado de desativação, sem capturar nem transcrever valores;
- incidentes, falhas, substituições novas e próximos passos, sem valores de chave ou tokens.

Não registre valores de chave, tokens de acesso, JWTs, senhas, e-mails, dados de usuários, headers completos ou arquivos `.env`. Não use hash de chave como substituto do registro operacional neste fluxo.

## Fontes oficiais consultadas

- [Supabase — API Keys](https://supabase.com/docs/guides/getting-started/api-keys): tipos, privilégios, `apikey`, aliases legados e armazenamento seguro.
- [Supabase — Migrating to publishable and secret API keys](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys): mudança dos consumidores públicos e server-side.
- [Supabase — Authorization headers](https://supabase.com/docs/guides/functions/auth-headers): API key em `apikey` e JWT do usuário em `Authorization`.
- [Supabase — Rotate a leaked or compromised API key](https://supabase.com/docs/guides/security/rotate-leaked-api-keys): substituir consumidores, confirmar uso e retirar chave comprometida; não reativar chave comprometida quando um consumidor faltou.
- [Supabase — JWT Signing Keys](https://supabase.com/docs/guides/auth/signing-keys): procedimento distinto para assinatura/verificação de JWTs e relação com chaves legadas.
