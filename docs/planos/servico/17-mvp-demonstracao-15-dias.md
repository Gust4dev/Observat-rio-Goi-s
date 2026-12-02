# Plano 17 — MVP demonstrável em 15 dias

> **Plano de implementação:** trabalhar diretamente em `main`; não criar branches ou worktrees. Commits pequenos e publicação automática pela integração Git/Vercel fazem parte da execução somente conforme a autorização já vigente para esta entrega. Não iniciar deploy manual em Production.

**Objetivo:** até o fim do Dia 15, demonstrar o Observatório no endereço Vercel atual com relatos textuais publicados logo após o envio, home alimentada por relatos reais, remoção administrativa auditada e todos os fluxos existentes do MVP utilizáveis de ponta a ponta, sustentando uma carga representativa de 50–60 sessões simultâneas.

**Arquitetura:** reutilizar o banco e os fluxos já existentes, separando a política de publicação do texto da autenticação, proteção antiabuso e revisão de fotos. Relatos textuais comuns ficam públicos ao concluir o registro; imagens continuam privadas até revisão humana; denúncias, respostas e “também me afeta” usam os contratos existentes, controles de origem/limite e moderação apropriada. A home, a lista e os detalhes leem as projeções públicas existentes e são invalidados após publicar ou remover.

**Stack:** Next.js 16.4.6, React 19.3, TypeScript, Supabase/Postgres/PostgREST/Storage, Vercel Production e Vitest/PGlite.

**Base observada:** `main` em `785e719e7548f984511d5d0a50e8537449a7e909`, com `origin/main` no mesmo SHA. Conforme registros de 23/11/2026 no Plano 15, a beta está publicada em `https://observatorio-go.vercel.app`; o cadastro salva `pendente`, e por isso o relato não entra na home pública até aprovação. A fila administrativa com decisão versionada foi conferida em Production nos registros anteriores. Não fiz nova consulta remota para elaborar este plano. A evidência de capacidade do Plano 16 é somente do PostgREST de staging.

## Restrições globais

- Permanecer na branch `main`; nunca criar/trocar branches ou worktrees para esta execução.
- Preservar integralmente qualquer arquivo já staged. No início de cada tarefa, conferir `git status --short`; não usar `git add .`, `git reset`, `git restore` ou `git stash`.
- O checkout inicial contém arquivos staged, incluindo `docs/api-contratos.md`, `docs/planos/servico/13-fechamento-go-mvp.md` e `docs/planos/servico/README.md`, além de diffs concorrentes em interface, testes e backend. Não editar arquivos staged. Ao tocar arquivos com diffs preexistentes, preservar o conteúdo e integrar sobre ele; se a alteração depender do conteúdo staged, avançar as tarefas independentes e relatar somente a dependência específica.
- O push em `main` dispara publicação Production. Usar o projeto Vercel autorizado `observatorio-go` e o endereço existente. Não trocar domínio, DNS ou Cloudflare neste MVP; manter Bot Protection da Vercel em Challenge. Não fazer deploy manual com `--prod`.
- O banco Production registrado no Plano 15 é `acxcqtknxjiwopdtjxoc`; confirmar o ref efetivo e as variáveis não secretas antes de qualquer mudança remota. Não misturar chaves entre projetos nem expor valores secretos.
- Relato de texto fica público imediatamente após sucesso do cadastro; não implementar detecção automática de má intenção nesta entrega. Mostrar antes do envio um aviso explícito de publicação imediata e exigir confirmação. Contato, token, identificadores privados, notas internas e caminhos do Storage nunca entram nas projeções públicas.
- Fotos não seguem a publicação imediata do texto: upload privado/quarentena, remoção de EXIF, revisão humana com alt/checklist e só então publicação. Para demonstração, usar imagens sintéticas/sem pessoas, rostos ou placas. Não habilitar coleta pública de fotos sem o responsável documentar consentimento e canal de retirada.
- Não redesenhar a interface. Fazer os controles existentes funcionarem, corrigindo somente mensagens, estados e navegação necessários para as jornadas.
- Não reservar dias inteiros só para validação. Executar testes direcionados junto de cada fatia e agrupar as jornadas integradas e a carga no fechamento, sem repetir baterias já aprovadas.
- Não repetir baterias que já passaram sem alteração relevante. Executar testes direcionados a cada fatia e uma validação integrada final no ciclo de testes.

## Resultado de produto

### Fluxos que precisam funcionar

1. **Relato público:** formulário → aviso/consentimento → envio idempotente → protocolo e link privado de acompanhamento → aparição na home, lista e detalhe público.
2. **Acompanhamento e exclusão:** titular consulta pelo token privado, vê situação e atualizações públicas e solicita exclusão; o relato desaparece das leituras públicas e o evento de auditoria permanece.
3. **Moderação pós-publicação:** administrador entra com MFA/AAL2, localiza relato já publicado, consulta detalhe, remove com motivo fechado, registra auditoria e confirma desaparecimento de home/lista/detalhe; restauração exige papel e motivo adequados.
4. **Participação pública:** “também me afeta”, denúncia e direito de resposta completam envio, limites, idempotência/deduplicação aplicável, retorno e destino administrativo. Nenhum desses controles fica desabilitado ou responde sucesso sem gravar.
5. **Fotos:** envio após registro, armazenamento privado, limpeza de metadados, revisão, publicação com alt, remoção e limpeza de órfãos. Texto continua público mesmo enquanto a foto aguarda revisão.
6. **Administração:** fila/paginação e detalhe, denúncias, respostas, atualização de situação, mescla de duplicidade, ações em lote, acesso auditado a contato, auditoria legível e equipe/MFA. O conjunto existente que não mudou será coberto por smoke integrado, sem reexecutar sua suíte unitária sem necessidade.
7. **Dados públicos:** home mostra relatos atuais; busca/lista/detalhe e mapa usam dados reais; indicadores mantêm supressão de células pequenas; nenhuma view pública expõe contato, token, IP, caminho de arquivo ou anotação interna.

### Capacidade-alvo mensurável

“50–60 usuários simultâneos” significa **sessões virtuais ativas por 30 minutos**, com pausas humanas: no patamar de 50, 38 navegam home/lista/detalhe/mapa, 6 executam registro/acompanhamento, 3 fazem participação/denúncia/resposta e 3 sessões AAL2 leem fila/detalhe e moderam; no patamar de 60, 45 navegam, 8 registram/acompanhamento, 4 participam e 3 moderam. Fazer rampa 20 → 40 → 50 → 60 e uma rajada curta de 90 sessões para localizar a margem, sem exigir que 90 seja suportado. **50 sessões estáveis é o mínimo de aceite; 60 é o alvo preferido.**

Critérios no caminho real `observatorio-go.vercel.app` → Vercel → Supabase:

- Pelo menos 50 sessões sustentadas por 30 minutos (alvo preferido: 60), sem reinício de serviço, sem timeout inesperado e com taxa de erro inesperado inferior a 1%; desafios WAF, respostas de validação e conflitos esperados são contados separadamente, mas desafio recorrente a usuários legítimos reprova a experiência.
- p95 de leituras públicas até 2 s; p95 de envio/participação e ações administrativas até 3 s; p99 até 5 s. Medir do cliente até a resposta, incluindo o caminho Vercel e banco.
- Nenhum relato perdido, duplicado sem intenção ou publicado duas vezes por retry; decisão concorrente resulta em um vencedor e conflitos versionados, sem sobrescrever alteração alheia.
- Um envio sintético confirmado fica visível em home/lista/detalhe em até 5 s; remoção administrativa ou exclusão pelo titular o oculta em até 5 s, incluindo leitura nova após invalidação de cache.
- Registrar CPU/conexões/uso e erros do banco, duração de funções, respostas 429 do Vercel, rate-limit da aplicação e latências por rota. Aumentar compute/plano somente após identificar o gargalo e apresentar a cobrança ao responsável.

O limite de 10 cadastros por hora por IP é compartilhado por pessoas atrás do mesmo NAT. O plano verifica isso no teste de carga; não confundir 60 sessões de navegação com 60 envios oriundos do mesmo IP.

## Debate e decisões

- **Decisão:** priorizar primeiro a fatia vertical relato → home → acompanhamento → remoção administrativa; depois conectar participação, respostas, fotos e indicadores. Isso cria valor demonstrável cedo e fornece a base da carga mista.
- **Não basta trocar `MODO_PUBLICACAO`:** `src/app/api/registrar/route.ts` fixa `p_moderacao: "pendente"`; `db/007_lacunas_do_desenho.sql` já aceita `publicado` e preenche `publicado_em`. Ao mesmo tempo, `src/lib/registro/participacao.ts` e outras rotas amarram disponibilidade a `moderar_tudo`. Criar uma configuração separada para publicação inicial do relato e manter proteções/moderação de outras ações independentes.
- **Alternativa rejeitada:** pré-moderar todos os textos. Contraria o objetivo explícito de mostrar imediatamente os relatos dos participantes.
- **Alternativa rejeitada:** inverter uma variável global e considerar terminado. Isso pode desligar participação, deixar a fila sem relatos publicados e manter o texto da interface prometendo análise prévia.
- **Capacidade:** não extrapolar os 75 pedidos de fila do Plano 16. Esse resultado veio de staging/PostgREST com pool aquecido; a mesma documentação registrou p95 de leitura fria de 11,6 s, e não mediu a jornada na Vercel.
- **Risco/dissidência ainda válida:** uma remoção posterior não desfaz cópia de conteúdo nocivo já publicado. A equipe de segurança defendeu retenção prévia de PII/ameaças; a decisão do responsável é publicar texto imediatamente sem classificador de intenção. Ela ressalta que consentimento do autor não autoriza expor terceiros e que views privadas não filtram texto deliberadamente público. Mitigações desta entrega: consentimento claro, aviso para não inserir dados pessoais, campos privados fora da view, denúncia acessível, moderação de remoção e capacidade de resposta operacional. Risco residual fica aceito e explícito, não “resolvido”.

## Plano diário

Contagem original: Dia 1 = **23/11/2026**. O registro do Dia 1 foi concluído. A partir desta atualização, o calendário é orientativo: integrar validação às tarefas e remover dias inteiros reservados somente a testes.

### Dia 1 — Congelar escopo e verificar o alvo

**Objetivo:** começar no estado real sem sobrescrever o trabalho compartilhado e fechar inventário de jornada/ambiente.

**Ações:** conferir SHA, estado staged/unstaged/untracked, variáveis por nome/escopo, deployment atual, Bot Protection, ref do Supabase e identidade AAL2 existente. Não ler/exibir segredos. Mapear cada fluxo acima para rota, componente, RPC/view e status atual. Confirmar quota e compute do Supabase/Vercel; Plano 15 registrou Supabase Production no Free. Desenhar um manifesto pequeno de dados sintéticos com prefixo `[DEMO-MVP]`, titular e chave de limpeza, sem usar dados de usuários.

**Arquivos/fontes:** `docs/planos/servico/13-fechamento-go-mvp.md`, `14-escala-fila-admin.md`, `15-beta-prod-execucao.md`, `16-capacidade-fila.md`, `src/app/api/**`, `src/components/**`, `db/001–025`, Vercel/Supabase CLI autenticadas.

**Aceite:** matriz fluxo→estado atual→lacuna preenchida no próprio Plano 17; `main` e projeto/ref confirmados; fixtures e procedimento de limpeza definidos; nenhum arquivo staged alterado e nenhuma variável/banco remoto modificado.

### Dia 2 — Contrato de publicação imediata e consentimento

**Objetivo:** deixar uma única regra explícita para publicação de texto, sem alterar o significado das proteções restantes.

**Arquivos prováveis:** `src/lib/registro/servidor.ts`, `src/lib/registro/staging.ts`, `src/lib/registro/schemas.ts`, `src/app/api/registrar/route.ts`, criar `src/app/api/registrar/route.test.ts`, `src/components/registro/RegistrarForm.tsx`, `src/components/registro/RegistrarForm.test.ts`, `src/app/registrar/page.tsx`. Ler o guia de Next.js local em `node_modules/next/dist/docs/` para qualquer mudança que dependa de API do Next.

**Mudança:** adicionar uma flag de Production explicitamente nomeada para publicação textual imediata, com parsing fail-closed; não reutilizar `MODO_PUBLICACAO` como controle de denúncia, resposta, foto ou proteção. A rota escolhe `publicado` apenas quando todos os gates de ambiente/origem/registro passam; usar a RPC já existente se ela preservar idempotência e auditoria. Exigir aceite da mensagem de publicação imediata. A confirmação informa protocolo e local para acompanhar/solicitar retirada. Atualizar os textos da página e os documentos públicos `src/app/regras/page.tsx`, `src/app/termos/page.tsx` e `src/app/privacidade/page.tsx` para explicar o que será publicado e como pedir retirada. HTML/texto continua escapado pelo renderizador.

**Aceite:** teste confirma que flag ausente/falsa não publica; Production autorizada grava `publicado` e `publicado_em`; repetição com mesma chave retorna a mesma ocorrência; nenhuma rota de foto/participação/admin perde seu gate; formulário e `/regras` deixam de prometer análise prévia.

**Validação:** `npx vitest run src/app/api/registrar/route.test.ts src/lib/registro/primitivas.test.ts src/lib/registro/participacao-http.test.ts src/components/registro/RegistrarForm.test.ts`. Sem escrita remota neste dia.

### Dia 3 — Home, lista, mapa e detalhe com relatos atuais

**Objetivo:** fazer a confirmação de publicação virar uma página pública atual e consistente.

**Arquivos prováveis:** `src/components/HomeConteudo.tsx`, `src/components/HomeConteudo.test.ts`, `src/components/MapaGoias.tsx`, `src/components/MapaGoias.test.ts`, `src/app/problemas/page.tsx`, `src/app/problema/[id]/page.tsx`, módulos de leitura em `src/lib`.

**Mudança:** mostrar os relatos mais recentes e linkar para “ver todos”; preservar os filtros/ordem/paginação existentes; remover selos fixos de dado fictício quando carregarem dados do banco, mantendo estados vazios claramente distintos de indisponibilidade. Integrar a consulta de home/lista com views públicas existentes; manter indicadores suprimidos e não buscar detalhe de cada relato em loop N+1. Publicar deve invalidar tags `problemas`, `municipios` e `indicadores` quando afetadas.

**Aceite:** um item público de fixture aparece em home/lista/detalhe; pendente/retido/removido não aparece; cada leitura é paginada/limitada; falha de banco não é apresentada como lista vazia; nenhuma credencial/contato/token está no HTML.

**Validação:** testes das páginas e componentes tocados; inspeção de consulta/contagem de chamadas e HTML renderizado. Preservar os diffs concorrentes existentes nesses componentes.

### Dia 4 — Fila pós-publicação e remoção administrativa

**Objetivo:** permitir localizar e remover relato que já nasceu público.

**Arquivos prováveis:** criar `db/026_fila_pos_publicacao.sql` e `db/tests/migracao_026_test.sql`; incluir o teste em `db/tests/run-pglite.mjs`; modificar `src/lib/admin/handlers/http.ts`, `src/lib/admin/handlers/http.test.ts`, `src/app/api/admin/fila/route.ts`, `src/components/admin/AdminConsole.tsx` e testes existentes do console.

**Mudança:** a migration 025 já aceita `p_moderacao='publicado'`, mas seu predicado de elegibilidade só inclui `pendente`/`retido`, fotos pendentes ou denúncias abertas. Na 026, ampliar esse predicado para incluir relatos publicados somente quando o filtro pedido for `publicado`; preservar cursor keyset, teto de página 100, filtros, versão esperada e grants. Adicionar filtro “publicados recentes” na fila e reaproveitar a RPC de remoção auditada. Não adicionar contagem exata cara nem índice sem plano SQL que justifique. Manter restauração restrita a papel com permissão.

**Aceite:** o teste de migration comprova que filtro publicado retorna somente relatos públicos não removidos; admin AAL2 localiza um relato publicado, remove com motivo de lista fechada, recebe conflito 409 em versão obsoleta, e evento aparece na auditoria; usuário anônimo não pode chamar RPC admin.

**Validação:** testes focados de fila/handlers e `npm run db:test` se houver SQL. Nenhuma migração remota antes de confirmar alvo `acxcqtknxjiwopdtjxoc` e compatibilidade com migration remota atual.

### Dia 5 — Cache, acompanhamento, exclusão e idempotência

**Objetivo:** fazer o titular conseguir confirmar e retirar seu conteúdo, inclusive com conexão instável.

**Arquivos prováveis:** `src/app/api/acompanhar/route.ts`, `src/app/api/excluir/route.ts`, `src/components/registro/AcompanharClient.tsx`, `src/lib/registro/token.ts`, `src/lib/admin/handlers/http.ts` e respectivos testes.

**Mudança:** conectar cadastro ao link privado de acompanhamento; mostrar situação e atualizações/respostas públicas; usar ação de exclusão já existente; confirmar cache invalidation após remoção do titular. Requisições repetidas devem retornar resultado coerente e nunca apagar relatos que não possuam o token.

**Aceite:** sequência browser registro→página pública→acompanhamento pelo token→pedido de exclusão→sumir em nova leitura; tentativa sem token/ID correspondente falha; auditoria fica append-only sem armazenar token em claro.

**Validação:** testes focados de HTTP/token/página. A jornada gravadora usa somente fixture `[DEMO-MVP]` criada e limpa pelo próprio fluxo.

### Dia 6 — Denúncia e “também me afeta”

**Objetivo:** habilitar as ações públicas hoje indisponíveis e fazer com que cada uma produza efeito visível e verificável.

**Arquivos prováveis:** `src/app/api/denunciar/route.ts`, `src/app/api/afeta/route.ts`, `src/lib/registro/participacao.ts`, `src/lib/registro/participacao-http.test.ts`, `src/app/problema/[id]/page.tsx`, `src/app/problema/[id]/actions-unavailable.test.ts`, `src/components/**` do detalhe.

**Mudança:** separar gate de participação da política de publicação de relatos. Usar Bot Protection gerenciada pela Vercel no deployment e limites atuais/dedicados; não desligar WAF nem introduzir Cloudflare/Turnstile como dependência deste MVP. Confirmar que as políticas de origem e idempotência/deduplicação permanecem no servidor e que a resposta ao público não revela conteúdo privado da denúncia.

**Aceite:** botões não são mais desabilitados; denúncia legítima chega à fila, duplicata segue regra da migration 022, tentativa contra relato não publicado/removido falha; “também me afeta” altera a resposta/indicador correto sem revelar a origem; abuso de limite responde estado claro.

**Validação:** testes HTTP e da página; uma chamada real de navegador no deployment depois que chegar ao teste integrado, não abrir agora uma sessão de dados remotos.

### Dia 7 — Resposta de interessado e atualizações oficiais

**Objetivo:** completar a participação institucional sem publicar texto de resposta sem revisão.

**Arquivos prováveis:** `src/app/api/resposta/route.ts`, `src/app/api/admin/respostas/**`, `src/app/api/admin/ocorrencias/[id]/atualizacoes/route.ts`, views/RPCs em `db/002_funcoes.sql`, migration/tests 022 e UI do detalhe/admin.

**Mudança:** habilitar envio de resposta associada a relato público, manter contato privado, deduplicar pela origem conforme contrato, e fazer revisão AAL2 antes de exibir resposta. Ligar alteração de situação/atualizações oficiais às views públicas somente quando `publica=true`; notas internas nunca entram na home.

**Aceite:** resposta enviada aparece pendente para equipe; após revisão aprovada aparece no detalhe; contato e texto não aprovado permanecem privados; resubmissão não multiplica itens; moderação e resposta aparecem na auditoria.

**Validação:** testes direcionados da API, RPC e detalhe; migration nova só se for necessária para corrigir contrato ou grant demonstrado.

### Dia 8 — Fotos opcionais com revisão humana

**Objetivo:** completar o ciclo de imagens sem bloquear a publicação do texto.

**Arquivos prováveis:** `src/app/api/imagem/route.ts`, `src/app/api/admin/imagem/route.ts`, `src/app/api/admin/fotos/[id]/revisao/route.ts`, `src/components/registro/EtapaFotos.tsx`, `src/components/GaleriaFotos.tsx`, módulos `src/lib/registro/imagem.ts`, `caminho-imagem.mjs`, migrations 014–016 e tests.

**Mudança:** permitir até o limite já configurado, validar bytes/MIME/dimensões antes de RPC/Storage, remover EXIF com `sharp`, armazenar na quarentena, apresentar estado “foto em revisão”, aprovar com checklist e alt antes de copiar ao bucket público, remover e limpar órfãos idempotentemente. Manter flag de fotos independente da publicação do relato. Não coletar foto identificável; usar imagem sintética na demonstração.

**Aceite:** ciclo upload→quarentena→revisão→publicação/remoção→limpeza passa; arquivo privado não tem EXIF; caminho de quarentena não é público; falhas parciais retornam resposta recuperável e não deixam foto publicável sem registro aprovado.

**Validação:** teste de rota/Storage local e fluxo integrado com fixture sintética; reusar Plano 04/Plano 16 sem repetir casos inalterados. Não ativar flag Production até política/consentimento e canal de retirada estarem apresentados no formulário.

### Dia 9 — Home completa, busca, mapa e indicadores

**Objetivo:** demonstrar o sistema, não uma tela vazia com formulário.

**Arquivos prováveis:** `src/components/HomeConteudo.tsx`, `src/components/MapaGoias.tsx`, `src/app/problemas/page.tsx`, `src/app/api/dados/route.ts`, views `v_ocorrencias_publicas`, `v_dados_painel`, `v_indicadores_gerais`, `db/019_supressao_indicadores.sql`, `db/023_totais_indicadores_suprimidos.sql`, testes de leitura pública.

**Mudança:** integrar home a relatos reais, manter recentes acessíveis por paginação, indicadores com supressão vigente, filtros municipais/categoria/situação e mapa que não baixa o conjunto todo. Corrigir estados de carregamento/zero/indisponibilidade e rótulos de dado demonstrativo que contradigam dados reais. Invalidação deve ocorrer ao publicar, atualizar situação, publicar resposta/foto ou remover.

**Aceite:** fixture é localizável via home, filtros, mapa e URL compartilhável; item removido desaparece; leitura sem dados mostra estado vazio; células pequenas seguem suprimidas; volume grande não altera o teto de retorno por request.

**Validação:** testes de leitura, paginação e mapa tocados; `npm run db:test` se SQL/schema mudar.

### Dia 10 — Completar console admin e operação

**Objetivo:** assegurar que a equipe consegue cuidar dos fluxos durante e após a demonstração.

**Arquivos prováveis:** `src/components/admin/AdminConsole.tsx`, rotas `src/app/api/admin/**`, `src/lib/admin/handlers/http.ts`, `src/app/api/admin/auditoria/**`, `src/app/api/cron/limpar-quarentena/route.ts`, `vercel.json` e testes dirigidos.

**Mudança:** fechar gaps observados em ações em lote, detalhe/coleções paginadas, papel de gestor/revisor, acesso auditado ao contato, revisão de denúncias/respostas/fotos, equipe e auditoria. Confirmar cron configurado na Vercel, execução e proteção por `CRON_SECRET`; manter SMTP sem envio não solicitado. Corrigir navegação/mensagens apenas para eliminar ação quebrada.

**Aceite:** papéis autorizados concluem ação; não autorizados recebem 401/403; leitura de contato deixa evento; lote é atômico/relata conflito sem sucesso parcial; cron repetido não deixa arquivo público nem apaga arquivo de outra ocorrência.

**Validação:** smoke focado de cada rota alterada e leitura read-only da configuração de cron; não repetir suite administrativa completa sem modificação relevante.

### Dia 11 — Perfil de desempenho e preparar teste de carga

**Objetivo:** chegar ao teste com medições e massa sintética pronta, sem criar carga cega na produção.

**Arquivos prováveis:** scripts novos `scripts/carga-mvp.mjs` e fixtures/relatório em `docs/planos/servico/17-mvp-demonstracao-15-dias.md`; rotas de dados e fila apenas se profiling apontar gargalo. Aproveitar consultas do Plano 16 e instrumento HTTP que separa cabeçalhos, socket e corpo.

**Mudança:** criar cenário reproduzível, rampa 20/40/60, pausas humanas, mix publicado, interações e moderação, marcação exclusiva `[CARGA-MVP-<execucao>]`, deadline/abortos, relatório de latência/erros e limpeza somente dos IDs criados. Confirmar teto de conexões, CPU, limites da Vercel/Supabase e o rate-limit por IP antes do teste. Otimizar somente consultas/projeções que sejam gargalo observado; nenhuma troca especulativa de índice/compute.

**Aceite:** uma execução curta de validação do harness cria e remove fixtures próprias; script aborta ao sair do alvo/ref esperado, não imprime tokens/segredos e verifica contagens antes/depois; Bot Protection continua em Challenge; rollback para modo anterior pode ser feito pela flag de publicação sem migration destrutiva.

**Validação:** apenas teste mínimo do harness e leitura das métricas do perfil. O teste completo fica reservado aos dias 13–15.

### Dia 12 — Congelar escopo e entregar release candidate

**Objetivo:** colocar o candidato no endereço Vercel e concluir o fechamento integrado sem criar uma fase separada de dias de teste.

**Ações:** revisar todos os fluxos e flags, documentação de uso/retirada, configuração de fotos, publicação, proteção e rate limits; confirmar que as migrations pendentes estão aplicadas no projeto/ref certo; coletar CI para a revisão final; confirmar o deployment automático `READY`; fazer uma smoke curta de saúde e página, sem fixture nova. Congelar features. Deixar plano de rollback: desligar cadastro ou voltar flag a pendente; não reverter migration destrutiva; manter banco/auditoria.

**Aceite:** commit/SHA e deployment estão relacionados; todos os fluxos classificados `pronto para validar`; nenhuma diferença local, migration pendente ou flag desconhecida; runbook de rollback operável. Se houver atraso, continuar a implementação e suas validações direcionadas sem chamar os testes restantes de uma fase concluída.

### Gate integrado A — Jornadas completas junto da integração

**Objetivo:** validar cada jornada completa assim que os dois fluxos de implementação estiverem integrados no deployment do endereço atual.

**Execução:** 3 contextos de usuário e 2 operadores autorizados; cobrir registro/imediata aparição, acompanhamento, exclusão, denúncia, afeta, resposta, foto (imagem sintética), moderação de relato/resposta/imagem, auditoria e leitura de home/detalhe. Verificar persistência e limpeza própria, retries, dupla submissão, versão obsoleta, perda de conexão e tentativa sem permissão.

**Aceite:** todos os fluxos de produto acima passam pelo browser real; resultado do banco coincide com páginas públicas; zero fixture ativa depois da limpeza, auditoria esperada preservada; segredo, token, contato e storage path ausentes no HTML/network bundle público.

**Cadência:** executar como uma passagem única depois da integração dos agentes. Se uma jornada falhar, corrigir o bloqueador no fluxo dono e repetir somente os passos afetados e seus contratos dependentes.

### Gate integrado B — Carga progressiva junto do fechamento

**Objetivo:** medir o patamar estável real e localizar o primeiro gargalo sem criar mais um dia reservado só a testes.

**Execução:** rodar o harness pelo endereço Vercel e não pelo PostgREST direto; rampa 20→40→60, 30 minutos no patamar 60 e rajada curta até 90. Usar só fixtures controladas, pausas e limites definidos. Não desligar Bot Protection para melhorar o número. Separar 429 de WAF, limite de aplicação, conflitos esperados e erros 5xx/timeout. Limpar apenas registros da execução e conferir contagens.

**Aceite:** alcançar os critérios de latência/erro/correção da seção de capacidade em 50 sessões; registrar se 60 também passou, p50/p95/p99, throughput, região/cliente, pool frio/quente, CPU/conexões, limites por origem e timestamp. Se 60 não passar, 50 sustentadas ainda atendem o mínimo; se 50 não passar, reduzir para 40, 20 etc. e documentar o maior patamar sem declarar o alvo cumprido.

**Cadência:** executar uma campanha de carga controlada depois do smoke integrado. Se o patamar mínimo falhar, corrigir o gargalo observado e repetir somente o cenário afetado; manter Bot Protection ativa.

### Gate integrado C — Regressão final, demonstração e aceite

**Objetivo:** fechar o estado de entrega sem inflar os resultados e sem uma fase de testes isolada no calendário.

**Execução:** uma rodada final da suíte integrada relevante e CI, `npm run db:test`, `npm run typecheck`, `npm run lint` nos arquivos alterados e `npm run build` com a fixture dummy prevista pelo projeto. Reproduzir no browser a jornada principal, confirmar health, home, fila AAL2, remover fixture, revisar métricas e ensaiar roteiro da apresentação. Verificar `git status`, commits em `main`, CI e deployment Production `READY`.

**Aceite:** GO do MVP somente se os fluxos da seção de produto estiverem demonstrados, as proteções e dados privados continuarem corretos, Production corresponder ao SHA validado e 50 sessões cumprirem os limites. Se 60 também passar, registrar 60 como capacidade comprovada. Se passar 50 mas não 60, comunicar “50 comprovados; 60 não comprovados”, sem estimar além. Se a capacidade ficar abaixo de 50, resultado **NÃO GO para o alvo de demonstração**, com gargalo e correção prioritária documentados.

## Ajuste de execução — validação contínua (23/11/2026)

O responsável concluiu o Dia 1 e determinou que não haja jornadas inteiras só de diagnóstico/teste. Portanto, os antigos gates dos Dias 13–15 acima são critérios integrados de aceite, não dias reservados: cada agente executa teste direcionado e lint/typecheck apropriados à sua fatia; o manager valida em fila; a jornada end-to-end, a suíte geral e a carga de 50–60 sessões são executadas uma vez após integrar os fluxos. Se algo falhar, corrigir a causa e retestar apenas o escopo atingido.

O registro completo e as evidências read-only do Dia 1 estão na seção anterior. O próximo trabalho é iniciar o Dia 2 e as tarefas independentes subsequentes sem repetir o inventário, as consultas de catálogo nem as verificações já registradas. O teste de carga usa o projeto/deployment Vercel autorizado e fixtures com allowlist exata; nenhuma equipe deve apagar dados por prefixo isolado.

### Continuação da implementação e validação em fila — 2026-11-24, 09:29 BRT

- As fatias de publicação imediata/consentimento e participação pública foram conferidas nos arquivos em `main`: já estão implementadas no commit `300f18e`; a flag dedicada de publicação não reutiliza `MODO_PUBLICACAO`, e denúncia/resposta preservam os gates próprios. O implementador informou 74 testes de cadastro/formulário e 33 de participação; o manager reproduziu 57 testes de cadastro/formulário/primitivas/fluxo e 33 de participação/estados indisponíveis, todos passando. Não houve alteração nesses fluxos.
- A task de superfícies públicas encontrou falha de robustez na home: se a leitura do catálogo remoto falhasse, o usuário perdia o município selecionado nos destinos de registro e lista. A home agora usa o catálogo local de 246 municípios como fallback, mantendo o painel do município como indisponível quando sua leitura remota falha. O teste reproduziu o erro e verifica os links/contexto; o manager validou os 8 testes de `HomeConteudo`, ESLint dirigido e typecheck.
- Leitura da home publicada em `https://observatorio-go.vercel.app/` confirmou navegação normal, seletor com 246 municípios, estado vazio explícito e **zero relatos públicos ativos**. Nenhum dado foi criado ou alterado nesta observação. O responsável confirmou a retirada das duas fixtures sintéticas já registradas como removidas; essa confirmação não autoriza criar outras fixtures públicas.
- As evidências anteriores mantêm 60 sessões/30 min no PostgREST Production e rajadas de 50 abas no app; nenhuma comprova 50 sessões ponta a ponta por 30 min. O runner local `scripts/load-mvp.mjs` requer um relato `[DEMO-MVP]` ativo para preflight e usa HTTP direto, anteriormente barrado pelo Vercel Challenge. Com zero relatos públicos, não executei nem contornei esse gate. Para fechar a capacidade sem falsificar conteúdo público, falta uma campanha por cliente browser real, sem novas escritas, ou uma autorização específica para fixture temporária criada e retirada pelo fluxo normal.
- Nenhuma migration, variável, dado remoto, domínio, deployment, commit ou push foi alterado nesta continuação. O diff de home permanece local e unstaged; os três blobs já staged continuam fora do escopo e intocados.

## Mapa de arquivos por área

| Área | Locais principais |
|---|---|
| Cadastro e controles | `src/app/api/registrar/route.ts`, `src/lib/registro/servidor.ts`, `src/lib/registro/staging.ts`, `src/lib/registro/schemas.ts`, `src/lib/registro/http.ts`, `src/components/registro/RegistrarForm.tsx`, `src/app/registrar/page.tsx` |
| Home e leitura pública | `src/components/HomeConteudo.tsx`, `src/components/MapaGoias.tsx`, `src/app/problemas/page.tsx`, `src/app/problema/[id]/page.tsx`, `src/app/api/dados/route.ts`, views públicas em `db/003_views.sql`, `db/009_view_sem_busca.sql`, `db/012_dados_painel.sql`, `db/019_supressao_indicadores.sql`, `db/023_totais_indicadores_suprimidos.sql` |
| Acompanhamento e participação | `src/app/api/acompanhar/route.ts`, `excluir/route.ts`, `denunciar/route.ts`, `afeta/route.ts`, `resposta/route.ts`, `src/lib/registro/participacao.ts` e `src/components/registro/**` |
| Admin | `src/components/admin/AdminConsole.tsx`, `src/app/api/admin/**`, `src/lib/admin/handlers/http.ts`, `db/018_admin_operacoes.sql`, `db/021_fila_moderacao_filtros.sql`, `db/025_escala_fila_admin.sql` |
| Fotos e retenção | `src/app/api/imagem/route.ts`, `src/app/api/admin/imagem/route.ts`, `src/app/api/admin/fotos/[id]/revisao/route.ts`, `src/lib/registro/imagem.ts`, `src/lib/registro/limpeza-imagens.mjs`, migrations 013–016/020 |
| Validação, CI e carga | `src/**/*.test.ts(x)`, `db/tests/**`, `scripts/ci/**`, `.github/workflows/ci.yml`, `scripts/carga-mvp.mjs` |

Os caminhos acima são prováveis com base no checkout atual; na tarefa do Dia 1, confirmar qualquer renomeação e acrescentar os arquivos exatos observados ao registro sem substituir o mapa histórico.

## Gates operacionais, rollback e custo

- **Dados/remotos:** antes de migrations ou gravações, identificar equipe/projeto/ref no CLI e comparar com os refs documentados. Migrations devem ser aditivas, transacionais quando possível, testadas no PGlite e verificadas por leitura após aplicar. Não usar dados de usuários como fixtures.
- **Production/Vercel:** é o endereço de demonstração escolhido, não um ambiente de staging separado. Cada push em `main` pode publicar; fazer integração pequena, aguardar CI/deployment, e smoke de leitura antes da próxima mudança remota. Nunca enviar pacote com `.env*`, `observatorio-privado`, `db` ou testes fora do build configurado.
- **Reversão:** desligar a flag de publicação/cadastro em Vercel interrompe novos envios; não transformar tudo de volta silenciosamente. Se for necessário reverter política, preservar relatos existentes e permitir que moderadores continuem removendo; não apagar auditoria nem relatos alheios. Vercel permite retornar ao deployment anterior se o runtime ficar indisponível.
- **Capacidade e preço:** o Plano 15 registrou projeto Supabase Production Free. A documentação atual informa que projetos Free podem ser pausados após sete dias de baixa atividade, e os limites de conexão dependem do compute. Vercel autoescala funções, mas o teto publicado não equivale à capacidade desta aplicação. Se banco ou plano impedir 60, medir o limite, apresentar custo exato de compute/plano, obter autorização para qualquer gasto e seguir com otimização sem declarar aceite prematuro.
- **Proteção:** Vercel Bot Protection Challenge permanece ativo, disponível em todos os planos; o teste deve distinguir bloqueio de cliente de teste da taxa de erro vista por navegadores legítimos. Não introduzir bypass permanente para ganhar throughput.
- **Chaves e domínio:** não rotacionar nem revogar chaves dentro destes 15 dias, conforme decisão do responsável de cuidar disso no GO final. Domínio próprio/Cloudflare/DNS não são critérios deste plano.

## Critérios finais de GO

GO exige simultaneamente: cadastro textual e aviso de publicação imediata coerentes; relatos reais visíveis logo após envio; home/lista/detalhe com conteúdo e filtros; acompanhamento e exclusão do titular; denúncia, “também me afeta” e resposta funcionais; ciclo de foto com revisão humana e dados não identificáveis; console AAL2 cobrindo remoção, atualizações, duplicidade, filas, auditoria e equipe; indicador e view pública sem vazamento; cron protegido; CI/build/deployment no SHA certo; zero fixture de carga esquecida; e medição de 50–60 sessões conforme os limites definidos.

Sem algum desses critérios, registrar precisamente o item como `PARCIAL` ou `NÃO GO`. O Plano 16 é referência de escala da fila, não substituto do teste end-to-end. O GO deste plano é apenas **MVP de demonstração no endereço Vercel atual**; não declara domínio próprio, revisão institucional final, proteção automática contra má intenção ou SLO de serviço público.

## Fontes atuais consultadas em 23/11/2026

- Vercel Bot Protection Managed Ruleset, disponível em todos os planos e capaz de servir JavaScript Challenge: [WAF managed rulesets](https://vercel.com/docs/vercel-firewall/vercel-waf/managed-rulesets), [Bot Management](https://vercel.com/docs/bot-management).
- Vercel Functions escalam, mas os limites máximos não representam capacidade aferida do app: [Function limits](https://vercel.com/docs/functions/limitations).
- Supabase Free pode pausar projeto com baixa atividade por sete dias; limites de conexão/pool variam conforme compute: [Project pausing](https://supabase.com/docs/guides/platform/free-project-pausing), [pooling e limites](https://supabase.com/docs/guides/database/connecting-to-postgres/pooling-and-limits).

## Registro do Dia 1 — 2026-11-23

**Fuso:** America/Sao_Paulo (BRT, UTC−03:00). **Início:** a hora do primeiro comando não foi capturada; não a estimei. A primeira leitura de relógio disponível durante o fechamento foi 13:07:08 BRT. **Fim:** 2026-11-23 13:23:21 -03:00 (BRT).

### Base e cadeia de evidências

- **Verificado nesta execução:** branch `main`; `HEAD` `785e719e7548f984511d5d0a50e8537449a7e909`; `origin/main` no mesmo SHA; `HEAD...origin/main` = `0 0`. A Production da Vercel aponta para esse mesmo SHA. A working tree continua contendo alterações concorrentes, então igualdade com `HEAD` não significa que o deployment contém os diffs locais.
- **Staged no início:** `M docs/api-contratos.md`, `A docs/planos/servico/13-fechamento-go-mvp.md` e `A docs/planos/servico/README.md`. Blobs staged registrados antes da edição: `9368fa83212c7a8312d65303b9120cf31276835d`, `6566ed9e49110616ab8cc6d4785a3913358e363f` e `a6543ac367d3c2f095feb1c3310134555f839a4b`, respectivamente. Permaneceram intocáveis durante o trabalho; a checagem final está registrada abaixo.
- **Unstaged no início:** 14 arquivos já rastreados: `AGENTS.md`; `db/tests/migracao_018_test.sql`; `scripts/e2e-admin-staging.mjs`; `scripts/lib/admin-ficticio.mjs`; `src/app/api/imagem/route.ts`; `src/components/HomeConteudo.test.ts`; `src/components/HomeConteudo.tsx`; `src/components/MapaGoias.test.ts`; `src/components/MapaGoias.tsx`; `src/lib/admin/handlers/http.test.ts`; `src/lib/admin/handlers/http.ts`; `src/lib/observabilidade/logger.test.ts`; `src/lib/registro/imagem-http.test.ts`; `src/lib/registro/participacao-http.test.ts`. O resumo inicial foi 304 inserções/91 remoções. Os estados `AM` de Plano 13 e README foram preservados exatamente como encontrados.
- **Untracked no início:** oito entradas: um caminho cujo nome começa por `2026-11-09` e contém quebra de linha; `docs/planos/servico/02-signup-staging.md`; `03-adocao-chaves-staging.md`; `04-seguranca-ponta-a-ponta.md`; `05-mvp-operacional.md`; este `17-mvp-demonstracao-15-dias.md`; `docs/planos/servico/runbook-chaves-supabase.md`; `src/lib/registro/cron-retention.test.ts`. O conteúdo de nenhuma delas foi alterado, salvo a inclusão deste registro no Plano 17.
- **Resumo staged inicial:** 3 arquivos, 438 inserções, conforme `git diff --cached --stat`. Nenhuma suíte foi executada; não houve leitura de relatos, contatos, tokens, IPs, textos de denúncia/resposta ou caminhos Storage. Nenhum write remoto foi executado.
- **Escala dos rótulos desta matriz:** **verificado nesta execução** = leitura atual de código, metadados/CLI, navegador ou consulta SQL de catálogo/agregados; **registrado anteriormente, não revalidado agora** = evidência de Planos 13–16; **inferência** = consequência provável, não execução observada; **não comprovado** = falta prova suficiente. Presença de rota/RPC não é prova de jornada completa.

### Debate de abordagem

A resolução do BMad retornou a sala instalada com cinco agentes, sem grupo de projeto chamado `mercury-team`; para cumprir as seis posições mínimas, o debate incluiu uma voz de segurança. Mary (analista), John (produto), Sally (UX), Winston (arquitetura), Amelia (desenvolvimento) e Vex (segurança) fizeram posições cegas. O choque ocorreu em três rodadas:

1. **Matriz de evidências:** Mary, John e Amelia atacaram a leitura “rota existe, logo fluxo funciona”; Sally acrescentou que a página pode continuar vazia depois de um recibo. O SHA implantado igual ao `HEAD`, as alterações locais concorrentes, o zero de itens públicos e o stub de participação sustentam manter estado local, runtime atual e histórico em colunas distintas. Rejeitada a alternativa de copiar o estado do Plano 15 como estado atual.
2. **Fixtures e limpeza:** Vex e Winston atacaram limpeza baseada apenas no prefixo: ele é público, copiável e não identifica autoria exclusiva. A decisão foi exigir `run_id` aleatório por execução, allowlist privada dos IDs criados, marcador exato, titular sintético e contagens agregadas antes/depois. A exclusão do titular não apaga hoje o hash em `tokens_gestao`; a execução futura deve abortar até existir invalidação verificada. Mescla, denúncias, respostas e auditoria podem deixar linhas append-only; “zero ativo” não será relatado como “zero linhas”.
3. **Leitura remota:** Winston e Vex atacaram autenticação ou probes por GET como se fossem neutros. `GET /api/cron/limpar-quarentena` executa limpeza com `apply: true`, e challenge/verify/login de MFA alteram estado ou consomem limite. Não foram chamados. Alternativa rejeitada: confirmar AAL2 desta sessão iniciando login. AAL2 permanece histórico até existir uma sessão já autorizada, sem criar uma durante o Dia 1.

**Decisão:** inventariar o checkout atual e o alvo remoto por fontes próprias; executar SQL somente após confirmar ref e ajuda do CLI, em transação `--read-only`; não tocar nos arquivos staged/diffs concorrentes. **Risco/dissidência em aberto:** grants e RPCs presentes não provam que a jornada administrativa esteja operacional; também não há prova atual de uma sessão MFA/AAL2 nem da navegação pública para uma fixture publicada.

### Matriz de fluxos

| Fluxo | Estado local | Estado remoto comprovado | Evidência local | Lacuna funcional e tarefa prevista |
|---|---|---|---|---|
| Cadastro de relato, publicação inicial e retry idempotente | **Parcial:** rota grava sempre `pendente`; a chave de idempotência existe no contrato da RPC. | **Verificado nesta execução:** Production tem os gates textuais ativos; contagens agregadas: 0 publicados, 0 pendentes/retidos ativos e 1 removido. Nenhum POST foi enviado. **Registrado anteriormente, não revalidado:** Plano 15 relata cadastro sintético pendente e exclusão posterior. | `src/app/api/registrar/route.ts:12–39`; `db/007_lacunas_do_desenho.sql:58–126`; `src/components/registro/RegistrarForm.tsx:56–77, 201–218, 256–258`. | **Dia 2:** flag separada, fail-closed, para publicação inicial; consentimento explícito e texto correto. Preservar a mesma chave/token no retry; provar que retry devolve a ocorrência original. Não reutilizar `MODO_PUBLICACAO`, que também protege outros fluxos. |
| Home e recentes | **Parcial:** consulta cinco relatos e indicadores; a tela diferencia vazio e lista, mas conserva marcadores de demonstração no checkout. | **Verificado nesta execução:** deployment atual no browser exibiu home vazia e zero indicadores; o banco tem zero relatos publicados. Não foi feito POST de prova. | `src/components/HomeConteudo.tsx:8–14, 28–36`; `src/lib/dados/consultas.ts:206–229`. | **Dia 3:** após o contrato do Dia 2, provar item novo na home, estado vazio vs indisponível e invalidação das tags após publicar/remover; **Dia 9** revisar rótulos demonstrativos e indicadores. |
| Lista, filtros e busca | **Parcial:** lista lê view pública, pagina e filtra por município/categoria; busca textual livre não foi localizada no contrato inspecionado. | **Verificado nesta execução:** view `v_ocorrencias_publicas` existe e recebe `SELECT` de `anon`; nenhuma fixture publicada para exercitar o resultado. | `src/app/problemas/page.tsx:11–23`; `src/lib/dados/consultas.ts:84–99`; `src/components/ListaProblemas.tsx`. | **Dia 3/9:** confirmar filtros, cursor e semântica de busca desejada; demonstrar a mesma fixture e retirada sem exceder limites por leitura. |
| Mapa e consulta por município | **Parcial:** mapa e seletor usam catálogo territorial e dados agregados; a tela atual explicita estado sem relatos. | **Verificado nesta execução:** home Production mostrou catálogo de municípios e mapa; 0 relatos publicados. Grants anon das views de dados/indicadores confirmados por SQL read-only. | `src/components/MapaGoias.tsx:28, 115–136`; `src/components/HomeConteudo.tsx:14, 32`; `src/lib/dados/consultas.ts:144–160`. | **Dia 3/9:** navegar por município com fixture, refletir publicação/remoção e confirmar que consulta não baixa o conjunto inteiro. |
| Detalhe público | **Parcial:** agrega ocorrência, imagens públicas, atualizações e respostas publicadas a partir das views. | **Verificado nesta execução:** views existem; estado atual não tem relato publicado nem imagem. Não foi aberto detalhe de fixture. | `src/app/problema/[id]/page.tsx:42–73`; `src/lib/dados/consultas.ts:102–141`. | **Dia 3:** abrir o mesmo ID compartilhável após publicação; conferir que removido/pendente e filhos privados não aparecem e que cache é invalidado. |
| Acompanhamento e exclusão do titular | **Parcial:** POST com token consulta a RPC; exclusão marca removido, apaga contato/imagens relacionadas e cria histórico. A rota de exclusão não revalida tags públicas; a RPC do checkout não remove o hash em `tokens_gestao`. O corpo da função remota não foi consultado, portanto a invalidação remota não está comprovada. | **Verificado nesta execução:** função existe, execução é restrita a `service_role`; 1 linha removida no agregado, sem leitura de token/linha. **Registrado anteriormente, não revalidado:** exclusão de fixture sintética e evento de auditoria nos Planos 15/16, não a jornada atual completa do browser. | `src/app/api/acompanhar/route.ts:14–18`; `src/app/api/excluir/route.ts:7–12`; `db/002_funcoes.sql:89–132`. | **Dia 5:** ligar link privado, situação e retirada pelo titular; acrescentar/provar invalidação; provar token inválido após retirada. Se o token continuar válido, não iniciar fixtures. Verificar Storage separadamente. |
| Denúncias | **Parcial:** endpoint chama RPC após Turnstile/limite; UI do detalhe pode estar indisponível; Production não tem os nomes de variáveis Turnstile necessários para estas rotas. | **Verificado nesta execução:** RPC existe e só `service_role` executa diretamente; 0 denúncias. `TURNSTILE_SECRET` e `NEXT_PUBLIC_TURNSTILE_SITE_KEY` ausentes por nome no escopo Production. | `src/app/api/denunciar/route.ts:1–3`; `src/lib/registro/participacao.ts:76–84`; `db/022_deduplicacao_participacao.sql:38–52`; `src/app/problema/[id]/page.tsx:74–75` (botão e aviso de sinalização indisponíveis). | **Dia 6:** separar gate de participação do cadastro textual, conservar deduplicação e fazer item legítimo chegar à fila; reavaliar requisito de proteção gerenciada no endpoint. |
| “Também me afeta” | **Indisponível:** a rota devolve `afetaIndisponivel`; botão permanece desabilitado e testes locais confirmam que não chama endpoint. | **Verificado nesta execução:** nenhuma confirmação agregada foi criada; não há execução pública a comprovar. | `src/app/api/afeta/route.ts:1–3`; `src/lib/registro/participacao.ts:101`; `src/app/problema/[id]/page.tsx:72–73`; `src/app/problema/[id]/actions-unavailable.test.ts:26–37`. | **Dia 6:** implementar persistência/deduplicação, retorno e contador com limites e sem guardar origem bruta; definir limpeza antes de habilitar a fixture. |
| Direito de resposta e atualizações oficiais | **Parcial:** envio e revisão têm endpoints/RPCs; resposta entra pendente e contato não é público. | **Verificado nesta execução:** RPCs de resposta/revisão e grants existem; 0 respostas e zero atualizações observadas por esta matriz agregada. Nenhuma submissão/revisão feita. | `src/app/api/resposta/route.ts:1–3`; `src/lib/registro/participacao.ts:91–97`; `src/lib/admin/handlers/http.ts:214–222`; `db/022_deduplicacao_participacao.sql:55–75`; `db/025_escala_fila_admin.sql:91–102`. | **Dia 7:** provar pendência → decisão AAL2 → publicação no detalhe; recusa deve manter o texto sintético fora do público, limpar hash de origem e deixar auditoria. Conteúdo fechado permanece dado residual, não fixture ativa. |
| Upload de fotos | **Parcial local; indisponível na configuração Production atual:** a flag está `false`. | **Verificado nesta execução:** buckets `imagens-publicas`/`imagens-quarentena` existem; respectivamente público/privado, JPEG até 2 MiB; 0 imagens. | `src/components/registro/EtapaFotos.tsx:15–56`; `src/app/api/imagem/route.ts:18–72`; `db/015_upload_imagens.sql:3–40`. | **Dia 8:** manter texto independente, usar JPEG sintético sem pessoas/placas/EXIF, provar quarentena privada, revisão e descrição alternativa antes de qualquer ativação. |
| Revisão, publicação e remoção de fotos | **Parcial:** revisão POST usa lease/RPC, aprovação copia ao bucket público e remoção apaga objetos; o GET da revisão não é mutação. | **Verificado nesta execução:** RPCs de preparação/moderação existem com grant authenticated; buckets estão corretos; 0 fotos. Nenhuma imagem/revisão executada. | `src/app/api/admin/fotos/[id]/revisao/route.ts:2`; `src/app/api/admin/imagem/route.ts:40–96`; `db/016_moderacao_imagens.sql:8–56`. | **Dia 8/10:** ciclo upload→revisão→publicação/remoção→limpeza de órfão idempotente; não usar o cron como probe. Política/canal de retirada seguem gates da ativação. |
| Login administrativo MFA/AAL2 | **Implementado localmente:** código valida claim `aal2` e tem rotas de fator, challenge, verify e sessão. | **Verificado nesta execução:** 1 administrador ativo e RPCs administrativas concedidas a authenticated, negadas a anon. **Registrado anteriormente, não revalidado:** Planos 15 e 16 documentam sessão AAL2 em Production/staging. Nenhum login/refresh/challenge foi tentado agora. | `src/lib/admin/auth/http.ts:76–81, 159–164`; `src/app/api/admin/auth/session/route.ts:2`; `src/components/admin/AdminConsole.tsx:160–166`. | **Dia 10/13:** validar com sessão já provisionada, papéis e MFA; não disparar login novo no Dia 1. |
| Fila, resumo e detalhe administrativo | **Parcial:** handlers e console chamam paginação/resumo/detalhe com limites. A migration 025 exclui relato publicado que não tenha outra pendência. | **Verificado nesta execução:** `admin_pagina_fila`, `admin_resumo_fila` e `admin_detalhar_ocorrencia` existem; authenticated executa e anon não. Fila não foi chamada; nenhum relato público disponível. | `src/app/api/admin/fila/route.ts:2`; `src/lib/admin/handlers/http.ts:144–182, 200`; `src/components/admin/AdminConsole.tsx:251–330`; `db/025_escala_fila_admin.sql:176–210, 228–243`. | **Dia 4:** migration/teste local da elegibilidade de publicados e filtro específico antes de depender de pós-moderação. Preflight de objeto atual primeiro; ledger remoto não existe para comparar sequência completa. |
| Remoção/restauração e auditoria da moderação | **Parcial:** actions `remover/restaurar` e motivos/versionamento existem; restauração requer papel acima de moderador. | **Verificado nesta execução:** RPC versionada e grants authenticated estão presentes; sem ação feita neste turno. **Registrado anteriormente, não revalidado:** decisão de remoção auditada em testes/runs anteriores. | `src/lib/admin/handlers/http.ts:18, 205–206`; `db/025_escala_fila_admin.sql:48–60`; RPC `admin_moderar_ocorrencia` observada no catálogo. | **Dia 4/10:** exercer em fixture publicável, remover e restaurar com motivos/papel corretos e confirmar auditoria e sumiço/aparição em leitura nova. |
| Situação e atualizações de ocorrência | **Parcial:** HTTP valida situação/evidência e chama RPC; atualizações públicas/internas têm flag. | **Verificado nesta execução:** `admin_atualizar_situacao` e `admin_adicionar_atualizacao` presentes/grant authenticated. Não exercidas. | `src/app/api/admin/ocorrencias/[id]/situacao/route.ts:2`; `src/app/api/admin/ocorrencias/[id]/atualizacoes/route.ts:2`; `src/lib/admin/handlers/http.ts:214–216`; `db/025_escala_fila_admin.sql:63–75, 152–175`. | **Dia 7/10:** provar atualizações públicas versus notas internas, versão concorrente e atualização do detalhe/cache. |
| Duplicidade e ações em lote | **Parcial:** rotas e RPCs versionadas existem. Mescla remove origem, não transfere filhos e deixa evento histórico. | **Verificado nesta execução:** RPCs/grants existem; nenhum lote/mescla exercido. | `src/app/api/admin/ocorrencias/[id]/mesclar/route.ts:2`; `src/app/api/admin/ocorrencias/lote/route.ts:2`; `src/lib/admin/handlers/http.ts:209–211`; `db/018_admin_operacoes.sql:45–61`; `db/025_escala_fila_admin.sql:105–149`. | **Dia 10/13:** validar atomicidade, conflitos/versionamento e limpeza de fonte/destino; incluir origem removida e filhos retidos no relatório agregado. |
| Contato, equipe e auditoria administrativa | **Parcial:** contato exige papel gestor; equipe superadmin; leituras e mutações passam pelo handler/RPC. | **Verificado nesta execução:** RPCs correspondentes presentes e limitadas a authenticated; 1 administrador ativo. Conteúdo/contato e auditoria não foram lidos. | `src/app/api/admin/ocorrencias/[id]/contato/route.ts:2`; `src/app/api/admin/equipe/route.ts:2`; `src/app/api/admin/auditoria/route.ts:2`; `src/lib/admin/handlers/http.ts:188–225, 234–256`; `db/017_admin_mfa_equipe.sql:13–59`. | **Dia 10/13:** provar RBAC, acesso ao contato com evento auditado, equipe e auditoria sem expor PII nem enviar convite/email real. |
| Indicadores e supressão de células pequenas | **Parcial:** views de indicadores e supressão estão no código; não há dados publicados para observar uma célula. | **Verificado nesta execução:** views de indicadores existem e recebem SELECT anon; as definições locais das migrations 019/023 implementam supressão. Sem ledger, a definição remota/versionamento não foi comparada. Há 0 relatos publicados. Nenhuma célula pequena observável. | `src/lib/dados/consultas.ts:158, 222–229`; `db/019_supressao_indicadores.sql:3–50`; `db/023_totais_indicadores_suprimidos.sql:1–9`. | **Dia 9:** conferir consulta, supressão primária/complementar com dados sintéticos e não inferir proteção de célula a partir de tabela vazia. |
| Cron de limpeza e retenção | **Parcial:** GET protegido pelo `CRON_SECRET` aplica limpeza; rotina privada limpa expirações. O cron é mutável apesar de ser GET. | **Verificado nesta execução:** deployment atual declara cron `0 6 * * *`; `interno.limpar_expirados()` existe e anon/authenticated não têm EXECUTE; configuração de rejeitadas é 365 dias (provisória). Execução/último sucesso não verificados. | `vercel.json:1`; `src/app/api/cron/limpar-quarentena/route.ts:7–12`; `db/020_retencao_imagens.sql:3–57`. | **Dia 10/11:** checar proteção/telemetria e limpeza somente no ensaio dedicado; não chamar cron no preflight. Confirmar policy, órfãos e resíduo sem apagar outra execução. |

### Vercel — consulta atual somente leitura

- **Verificado nesta execução:** Vercel CLI autenticada como `mercurygestoria-9113`, equipe `mercurygestoria-9113s-projects`; projeto `observatorio-go`, ID `prj_5c7PyLdrz6B3gPX4rN7oPUS1GN28`, Production Branch `main`. O alias observado em `inspect` é `https://observatorio-go.vercel.app`.
- O `list` e `inspect` apontaram o deployment Production mais recente como `READY/PROMOTED`, ID `dpl_DVhniFcwpz6vD77iYddUzhZdcGht`, no alias, SHA `785e719e7548f984511d5d0a50e8537449a7e909`. O `HEAD`/`origin/main` coincide. A listagem também devolveu duas publicações mais antigas, não usadas como estado atual. O horário `createdAt` do último deployment foi convertido de epoch para 10:45:36 BRT; não foi usado para inferir comportamento do app.
- **Verificado nesta execução:** o GET de configuração do projeto informou firewall ativo, managed `bot_filter` ativo com ação `challenge`, SSO restrito a Preview, proteção de fork Git ativa, projeto no plano Vercel Hobby e região padrão de função `iad1`. Não houve alteração em proteção, domínio, alias ou deployment. A aba normal do browser já aberta exibiu a home, catálogo municipal e estado vazio; não foi iniciado POST nem se provocou desafio. Não fiz GET por Node/CLI ao alias nesta rodada.
- **Variáveis — nomes/escopos sem valores:** Production lista `AMBIENTE_REGISTRO`, `BETA_REGISTRO_PROTEGIDA_VERCEL`, `BETA_REGISTRO_TEXTUAL_ATIVA`, `CRON_SECRET`, `FOTOS_HABILITADAS`, `HMAC_SEGREDO`, `LIMITE_ACOMPANHAR_MAXIMO`, `LIMITE_ADMIN_JANELA_SEGUNDOS`, `LIMITE_ADMIN_MAXIMO`, `LIMITE_DENUNCIA_MAXIMO`, `LIMITE_EXCLUIR_MAXIMO`, `LIMITE_FOTO_MAXIMO`, `LIMITE_JANELA_SEGUNDOS`, `LIMITE_REGISTRO_MAXIMO`, `LIMITE_RESPOSTA_MAXIMO`, `MODO_PUBLICACAO`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_PRODUCTION_DATA_APPROVED`, `SUPABASE_PRODUCTION_PROJECT_REF`, `SUPABASE_SECRET_KEY`, `TRIAGEM_JANELA_SEGUNDOS`, `TRIAGEM_LIMITE_ORIGEM` e `TURNSTILE_HOSTNAME`. Preview lista `ACESSO_STAGING_SENHA`, `ACESSO_STAGING_USUARIO`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL` e `SUPABASE_SECRET_KEY`. Os nomes de Turnstile `TURNSTILE_SECRET` e `NEXT_PUBLIC_TURNSTILE_SITE_KEY` não estão listados em Production; a beta textual usa Bot Protection gerenciada.
- **Configuração não secreta verificada em processo isolado (diretório temporário, projeto/equipe explícitos):** Production = `AMBIENTE_REGISTRO=production`, `BETA_REGISTRO_TEXTUAL_ATIVA=true`, `BETA_REGISTRO_PROTEGIDA_VERCEL=true`, `FOTOS_HABILITADAS=false`, `MODO_PUBLICACAO=moderar_tudo`, `SUPABASE_PRODUCTION_DATA_APPROVED=true`, `TURNSTILE_HOSTNAME=observatorio-go.vercel.app`; ref configurado e host Supabase correspondem a `acxcqtknxjiwopdtjxoc`. A leitura `GET /auth/v1/settings` retornou 200 e `disable_signup=true`. Três valores Secret não puderam ser injetados pelo CLI; nenhum valor secreto foi exibido. A execução inicial de `env run` no checkout herdou `.env.local` e foi descartada; a repetição em diretório temporário forneceu a observação válida.
- **Limitação de manuseio:** um GET de metadados do projeto incluiu no retorno do CLI campos cifrados de ambiente; não eram plaintext, não foram copiados para arquivo/plano nem decodificados. As leituras de escopo foram então feitas pelo `env ls` textual filtrado a nomes, sem `--json`, `env pull` ou dump de ambiente.
- **Registrado anteriormente, não revalidado:** o Plano 15 descreve browser atravessando Challenge e um GET por Node recebendo 429. Não repetimos o GET por Node nem alteramos o Challenge. A home no browser desta execução é apenas observação de página renderizada; não substitui a prova de uma requisição fria.

### Supabase Production — consulta atual somente leitura

- **Verificado nesta execução:** `supabase whoami` autenticado; o email/ID pessoal da sessão foi omitido deste registro. `projects list` confirmou o projeto `Observatorio-Goias-Production`, ref explícito `acxcqtknxjiwopdtjxoc`, estado `ACTIVE_HEALTHY`, região `sa-east-1`, Postgres 17.12.0.000. O comando não vinculou a pasta local a outro ref. O dashboard web redirecionou a sessão desta máquina para Sign in; compute/plano não puderam ser confirmados pelo painel.
- **CLI SQL:** help de `supabase db query` confirmou suporte a `--read-only`. As duas consultas usaram `--remote=acxcqtknxjiwopdtjxoc --read-only`, e a consulta confirmou `transaction_read_only=on`. Foram SELECTs de catálogo/configuração e contagens agregadas; sem instrução de escrita e sem contato/conteúdo pessoal. O `ROLLBACK` explícito não foi necessário/suportado pelo invólucro da CLI para a consulta única read-only; a transação encerrou ao término do comando.
- **Ledger e objetos — verificado:** `supabase_migrations.schema_migrations` não existe. Não se conclui que todas as migrations locais estão aplicadas. O catálogo lista 10 views públicas (incluindo `v_ocorrencias_publicas`, `v_dados_painel`, views de indicadores, `v_imagens_publicas`, atualizações/respostas e fila). `admin_pagina_fila`, `admin_resumo_fila`, `admin_detalhar_ocorrencia`, RPCs versionadas e RPCs de cadastro/acompanhamento/participação/foto estão presentes. A checagem de privilégios encontrou `anon` sem EXECUTE nas RPCs administrativas e de escrita, `authenticated` com EXECUTE nas administrativas, `service_role` com EXECUTE nas RPCs de escrita, e anon com SELECT nas views públicas consultadas, mas sem SELECT direto na tabela base `ocorrencias`.
- **RLS/storage — verificado:** RLS ativo em `ocorrencias`, `imagens`, `denuncias`, `respostas`, `administradores` e `historico_moderacao`; `FORCE ROW LEVEL SECURITY` não está ligado nessas tabelas. Buckets `imagens-publicas` (público) e `imagens-quarentena` (privado), ambos limitados a 2 MiB e MIME `image/jpeg`.
- **Auth — verificado:** configuração do escopo Production confirmou host/ref, HTTP 200 em `/auth/v1/settings` e `disable_signup=true`; nenhuma conta foi criada nem alterada.
- **Agregados em 23/11 às 13:00:45 BRT — verificado:** 1 ocorrência total, 0 publicadas, 0 pendentes/retidas ativas, 1 removida, 0 denúncias, 0 respostas, 0 imagens e 1 administrador ativo. A query não classificou a ocorrência removida pelo marcador de fixture; Plano 15 documenta uma fixture anterior removida, mas não se atribuiu essa linha sem ler conteúdo.
- **Métricas — verificado:** CLI `inspect db db-stats` mostrou tamanho do banco 13 MB, tabelas 88 kB, índices 528 kB, WAL 112 MB, cache de índice 0,99 e de tabela 1,00. O comando read-only `inspect db role-stats`, direcionado ao ref confirmado, mostrou 60 conexões de limite por role e conexões ativas por role; o próprio resultado rotula `environment=unverified`, então isto não estabelece quota global do projeto nem compute do projeto. CPU, compute ativo, quota global e plano atual não foram disponibilizados pelas respostas da CLI usada. **Registrado anteriormente, não revalidado:** Plano 15 identifica projeto Free; a listagem atual não traz plano/compute. A sessão web do dashboard não estava autenticada.
- **Retenção — verificado:** `interno.configuracao_retencao` e `interno.limpar_expirados()` existem; prazo de retenção de imagens rejeitadas = 365 dias, explicitamente provisório de engenharia. Anon e authenticated não têm EXECUTE na rotina privada. Não executamos cron nem rotina de limpeza.

### Manifesto de fixtures `[DEMO-MVP]` — planejamento, nenhuma gravação no Dia 1

1. **Namespace:** gerar um `run_id` aleatório por execução; o título e descrição de cada relato conterão `[DEMO-MVP:<run_id>]` e um ordinal sintético. Gerar uma allowlist privada com os IDs retornados pelo fluxo de criação; o prefixo serve para busca agregada, não é autorização de exclusão.
2. **Quantidade mínima para cobrir as jornadas:** quatro relatos textuais sintéticos (um para cadastro/retry/home/lista/detalhe/acompanhamento; um para remoção/restauração; dois para mescla de duplicidade); uma denúncia e uma resposta pendentes associadas a um relato público; uma confirmação “também me afeta” quando o fluxo existir e houver cleanup definido; uma imagem JPEG sintética sem rostos/placas/EXIF ligada a um dos relatos. Não criar usuário admin: usar somente operador institucional já autorizado com MFA/AAL2.
3. **Titular e credenciais:** cada execução terá titular fictício criado pelo próprio fluxo e identificado pela combinação privada `(run_id, ID exato da fixture)`. Token de acompanhamento e eventual contato sintético ficam em cofre temporário do runner; nunca em documento, terminal, screenshot ou log. Se resposta exigir contato, usar destino reservado `.invalid` e bloquear qualquer envio de email. Sem token válido para o ID exato, não executar exclusão.
4. **Limpeza planejada por fluxo:** cada relato remanescente será retirado por `POST /api/excluir` do próprio titular. A fixture de duplicidade passa primeiro pela mescla administrativa, que marca a origem removida e registra auditoria; seus filhos não são transferidos. Denúncia fecha em `POST /api/admin/denuncias/{id}/resolver`; resposta é rejeitada em `POST /api/admin/respostas/{id}/revisar`; depois o relato titular é retirado. Essas linhas sintéticas fechadas podem permanecer como resíduo histórico, sem estado pendente e com hashes de origem limpos. A imagem passa por `POST /api/admin/imagem` com ação `remover`; objeto órfão só é purgado no cron autorizado de limpeza, em janela controlada e depois de confirmar que os IDs pertencem à execução. Não chamar cron genérico para “ver se funciona”.
5. **Gate obrigatório sobre token:** o código local da RPC `solicitar_exclusao_por_token` apaga contato, conteúdo e linhas de imagem, mas não remove `tokens_gestao`; acompanhar/consultar slot de foto ainda consulta essa tabela. O Dia 5 deve implementar ou demonstrar invalidação segura do token removido antes de liberar uma fixture com titular. Se o token continuar utilizável, abortar o ensaio e não alegar limpeza integral.
6. **Antes/depois:** com SQL `--read-only` no ref conferido, emitir somente contagens agregadas por `run_id`/allowlist: relatos ativos por estado; filhos pendentes de denúncia/resposta; imagens pendentes/publicadas e objetos dos buckets ligados apenas aos IDs da execução; tokens válidos da execução. Aceite de limpeza = zero relatos publicáveis ou pendentes, zero participações pendentes, zero imagem acessível/publicável e zero token utilizável; conferir auditoria append-only esperada separadamente. Relatos removidos, linhas encerradas de denúncia/resposta e eventos de auditoria podem continuar no banco e serão contados como resíduo histórico sintético, nunca apresentados como “zero linhas”. O `run_id` e IDs não aparecerão no Plano.
7. **Abortos imediatos:** parar antes de qualquer POST se o project/ref não for exatamente o Production autorizado para o ensaio; se alias/ambiente não corresponderem; se o marcador não incluir o `run_id` desta execução; se a allowlist tiver ID não criado por este run; se o titular/token não resolver exatamente para a fixture; se houver email real, foto identificável ou dado de usuário; se não houver operador AAL2 quando a ação exigir; ou se contagem inicial indicar colisão/resíduo de outra execução. Nunca limpar por prefixo sozinho.

### Riscos priorizados para Dias 2–12

1. **Crítico — publicar sem poder retirar/atender abuso:** relato nasce `pendente` e a UI ainda promete análise; a publicação imediata expõe texto a cópia externa. As rotas denúncia/“também me afeta” não estão utilizáveis na configuração atual. Fechar consentimento, aviso, retirada e moderação dos Dias 2, 5 e 6 antes de divulgar fixtures.
2. **Crítico — fila não enxerga relato publicado limpo:** predicado da migration 025 inclui `pendente/retido`, foto pendente ou denúncia aberta. Um relato recém-publicado sem filhos pode escapar da fila. Corrigir e testar no Dia 4 antes de publicar texto imediatamente.
3. **Alto — token continua válido após exclusão:** a RPC atual não apaga `tokens_gestao`; a limpeza do titular pode retirar o conteúdo sem revogar a chave de acompanhamento. Tratar como gate do Dia 5.
4. **Alto — cache defasado:** consultas públicas têm cache de minutos; a rota do titular não chama `revalidateTag`. Dia 3/5/9 precisam verificar publicação e retirada em leitura nova.
5. **Alto — migrações sem ledger:** o catálogo mostra objetos, mas `schema_migrations` não existe; há registros históricos com classificações distintas do ref de staging. Fazer preflight por objetos/assinaturas antes de qualquer migration; nunca inferir sequência aplicada pela árvore local.
6. **Alto — operabilidade admin/foto:** 1 administrador ativo é contagem, não sessão AAL2; foto está desligada e política de retenção é provisória. Confirmar operador, RBAC, consentimento e ciclo de foto antes dos Dias 8/10/13.
7. **Médio/alto — custo e latência:** Vercel Hobby/`iad1`, Supabase Free documentado anteriormente e banco `sa-east-1`; distância de região pode afetar p95 (**inferência**, não medição desta execução). Plano 16 mede staging/PostgREST aquecido, não o caminho Vercel Production. Dia 11 precisa obter quotas/compute e medir cliente→Vercel→DB sem desativar Challenge.
8. **Médio — cron destrutivo e observabilidade:** o caminho de limpeza é GET com `apply: true`; schedule existe, mas execução/último sucesso não foi verificado. Dias 10/11 devem medir por logs e executar apenas em janela com allowlist, não em probe casual.

### Dia 2 — ordem de execução por dependência

1. Ler novamente os gates locais de registro já mapeados, sem mexer em arquivo staged: `src/lib/registro/servidor.ts`, `staging.ts`, `schemas.ts`, `src/app/api/registrar/route.ts` e `src/components/registro/RegistrarForm.tsx`. A `BETA_REGISTRO_TEXTUAL_ATIVA` atual habilita cadastro protegido; não deve mudar o significado para publicação.
2. Definir contrato/flag própria para publicação textual imediata com parsing fail-closed; usar `p_moderacao='publicado'` apenas quando o gate e o consentimento explícito passam. Preservar idempotência, token/protocolo e auditoria. Começar pelos testes direcionados de flag ausente/falsa, publicação e retry.
3. Atualizar aviso/consentimento no formulário e textos de `/regras`, `/termos` e `/privacidade`: explicar publicação imediata, dados visíveis, risco de cópia, canal de retirada e limite de atendimento; manter contato/token/IP fora da view pública. Confirmar que fotos, denúncia, resposta e admin continuam com gates independentes.
4. Só depois do contrato local aprovado seguir ao Dia 3: home/lista/mapa/detalhe com fixture, cache e estados de indisponibilidade. Não criar dados remotos no Dia 2; nenhuma mudança Production/SQL é pré-requisito para essa fatia.

### Fechamento e preservação

- **Alterações permitidas realizadas:** somente a inclusão deste `Registro do Dia 1` no arquivo novo `docs/planos/servico/17-mvp-demonstracao-15-dias.md`.
- **Remotos:** nenhuma alteração de variáveis, firewall, Challenge, alias, deployment, banco, Auth, Storage, usuários, fixtures ou auditoria. Nenhum commit/push/deploy.
- **Checagem staged ao fim:** verificada após comparar os três blobs staged com os hashes iniciais acima; permanecem idênticos.
- **Encoding:** UTF-8 sem BOM, validado com decoder estrito após a gravação.

### Integração da fila e retirada de imagens em Production — 23/11/2026, 14:07 BRT

- Confirmei pela CLI o projeto Supabase `Observatorio-Goias-Production`, ref `acxcqtknxjiwopdtjxoc`, ativo na região `sa-east-1`. O preflight no mesmo ref, em transação read-only, encontrou a fila, a moderação versionada e a função interna da 025, além das colunas de imagem exigidas. O catálogo não contém ledger `supabase_migrations.schema_migrations`. Os registros consultados já comprovavam os objetos necessários da 025.
- Apliquei apenas `db/026_fila_pos_publicacao.sql` em transação, pelo comando `npx --no-install supabase db query --remote=acxcqtknxjiwopdtjxoc --file db/026_fila_pos_publicacao.sql --yes`, com exit 0. SHA-256 do arquivo aplicado: `913a63345de5054226a69c876937a72fb87c1ca7bfe31daef069a7d334dab77d`.
- O catálogo pós-migração confirmou a nova RPC de remoção com retorno `text[]`, `SECURITY DEFINER` e `search_path` vazio, grant de execução a `authenticated`, ausência de grant a `anon` e `service_role`, trigger de retirada de imagens ativo e revogação de token no ramo de exclusão definitiva. Permaneceram zero relatos publicados e zero imagens. A prova do comportamento com fixtures é local e não houve gravação de dados de teste.
- A aplicação Vercel precisa publicar o handler novo para iniciar a purga após remoção pela interface. A versão anterior segue compatível com a RPC de moderação existente. Se o bucket público ficar indisponível para a exclusão, a galeria deixa de listar os objetos imediatamente e o cron reconcilia os órfãos. Um URL direto conhecido pode continuar acessível até o Storage efetivar a purga.

### E2E das ações do console — 23/11/2026

O ensaio em staging comprovou lote versionado e atômico, situação e atualização pública, isolamento da nota interna, leitura auditada de contato, mescla, equipe com convite manual e auditoria. O pós-check confirmou duas ocorrências anonimizadas, zero relatos públicos, zero atualizações públicas, zero tokens e HTTP 404 nos dois detalhes. As três linhas sintéticas da timeline e os eventos de auditoria permanecem somente-inserção. O [relatório do console](17-e2e-console-staging.md) registra a correção do runner e os limites da prova.

A jornada pública de Production e as medições de capacidade estão no [relatório E2E público](17-e2e-public-production.md). A retomada confirmou 50 abas em cinco rotas e 624 registros CDN `allow` sem 429/5xx por 46 segundos; isto reforça a rajada, mas não cumpre o soak de 30 minutos definido no aceite.

### Validação integrada local — 23/11/2026, 20:56–20:59 BRT

- `npm test`: 59 arquivos e 612 testes passaram. `npm run db:test` passou, incluindo a migration 026. `npm run typecheck` passou. `npm run lint` terminou sem erros e com um aviso preexistente de `<img>` em `src/app/problema/[id]/opengraph-image.tsx:17`.
- O build inicial sem fixture falhou no gate esperado: a configuração local não aprovou a origem Supabase para Production. Repeti uma vez com servidor fixture CI vazio em `127.0.0.1:54321`, `VERCEL_ENV=preview` e chaves sintéticas; `npm run build` passou e gerou 51 páginas. A fixture não respondeu ao endpoint de health, portanto os logs `503` de health/configuração não são prova de disponibilidade do banco remoto.
- `npm run ci:check-public-bundle` passou com marcador sintético de `sb_secret`; o marcador não foi encontrado no bundle público. `git diff --check` passou, com avisos de conversão LF/CRLF. A porta 54321 ficou livre depois do build.
- Nenhum código de produto, arquivo staged ou estado remoto foi alterado nesta rodada. O build local com fixture não substitui o deployment Vercel nem a lacuna de carga ponta a ponta: a medição de 50 sessões sustentadas via aplicação publicada continua não comprovada.

### Continuação coordenada — 24/11/2026, 09:55 BRT

- **Checkout:** `main` em `300f18e94ea5d3847b535dd9cba6bf436a606b4d`, igual a `origin/main`. Os três arquivos staged (`docs/api-contratos.md`, Plano 13 e índice) foram preservados. Nenhum commit, push ou deploy foi feito nesta retomada.
- **Contador “Também me afeta”:** a rota devolve o total público confirmado em leitura sem cache após o POST, inclusive em retry; o componente atualiza a contagem imediatamente e trava cliques duplicados. O teste de componente confirma total 3→7 com props antigas, um único POST em cliques repetidos e retry após resposta perdida. Passaram 34 testes focados, ESLint direcionado e typecheck.
- **Participação na configuração publicada:** `vercel env run` em diretório temporário confirmou flags de beta textual, participação protegida pela Vercel, aprovação da origem, ref coincidente e “Também me afeta” habilitado. As variáveis Turnstile não estão definidas; a beta usa a proteção gerenciada da Vercel. `FOTOS_HABILITADAS=false` permanece intencional. Nenhum valor de chave foi impresso nem variável alterada.
- **Leitura visual read-only:** Production mantém estados vazios corretos, sem Challenge observado em `/`, `/problemas`, `/municipios`, `/dados` e `/registrar`. O cadastro informa que o texto será público e alerta para não enviar dados pessoais; nenhuma submissão foi feita. Banco segue com zero relato público após a retirada das duas fixtures sintéticas solicitada pelo responsável.
- **Carga pela aplicação:** a tentativa de recarregar as 50 abas concorrentes excedeu o limite da automação do navegador e não retornou amostra completa. Esse resultado não é uma medição válida e não altera os resultados anteriores: rajadas curtas via app passaram; o único soak de 30 minutos continua sendo PostgREST (60 sessões). As abas temporárias foram fechadas. Não contornamos WAF, não criamos relato de teste e não fizemos escrita em Production.
- **Lacunas que ainda afetam GO:** falta uma campanha ponta a ponta sustentada sem contornar WAF; a home está vazia porque não há conteúdo público real; e fotos continuam desligadas até a política humana/jurídica e a autorização operacional estarem fechadas. Denúncia e resposta estão habilitadas por configuração da beta, mas ainda não foram enviadas em Production.
- **Fechamento local integrado desta retomada:** `npm test` — 61 arquivos/620 testes; `npm run db:test`; `npm run typecheck`; `npm run lint` (zero erros, 1 aviso preexistente de `<img>`); build Production com a fixture vazia da CI — 51 páginas; scanner de bundle com marcadores secretos fictícios; `git diff --check`: todos passaram. O build registrou 503 de health/configuração porque a fixture CI só responde às views públicas e não implementa health; isso não é falha de build nem evidência de saúde remota. A fixture foi encerrada e a porta 54321 liberada.
- **Publicação progressiva em `main`:** commit `db435c6` enviado de forma fast-forward. O commit contém somente os oito arquivos de home/participação; os blobs previamente staged de API contract, Plano 13 e índice mantiveram seus hashes originais e não entraram no commit. A Vercel criou `dpl_5yTx8BZMU779BwfUu7LggvJHTznx`, alvo Production, estado `READY`, com alias `observatorio-go.vercel.app`. Uma leitura GET por PowerShell recebeu HTTP 429; não tentei contornar a proteção. Por isso, o novo runtime ainda precisa ser verificado numa sessão de navegador normal.

### Continuação coordenada — 24/11/2026, 10:25 BRT

- **Runtime publicado:** uma sessão normal do Brave carregou `https://observatorio-go.vercel.app/` com navegação, seletor dos 246 municípios, mapa, formulário e estado vazio. Indicadores e relatos recentes continuam em zero após a retirada das duas fixtures sintéticas. Esta leitura prova a home do deployment atual, não a jornada de criação nem a capacidade sustentada.
- **Dias 5–7, implementação local:** “Também me afeta” agora permite retry idempotente quando o registro retorna `202`, mas a leitura do total falha; mantém o total anterior e informa a incerteza. Teste dirigido antes/depois, 3 testes do componente, ESLint e typecheck passaram. A revogação do token após exclusão, a invalidação de cache e os fluxos de denúncia/resposta têm evidência anterior em Production/staging, sem repetição remota nesta rodada.
- **Dia 10, implementação local:** console abre denúncias em “Aberta” e respostas em “Pendente”, permite todos os estados/histórico e preserva filtro na paginação. Manager reproduziu 56 testes de API/admin, ESLint dirigido e typecheck.
- **Dia 8, implementação local:** remoção de foto devolve confirmação do estado de banco com `limpeza_pendente` se o Storage falhar, tenta apagar ambas as cópias, permite retry e verifica a chave antes de reservar a operação. Manager reproduziu 21 testes do handler de imagem e ESLint; o ciclo completo tem evidência anterior em staging. `FOTOS_HABILITADAS=false` continua em Production; nenhum dado/objeto remoto foi alterado nesta rodada.
- **Dia 9, implementação local:** mapa, home e página municipal agora dizem “dados agregados não exibíveis” quando a supressão impede divulgar células, e os totais são rotulados como indicadores públicos. Manager reproduziu 18 testes de home/mapa/página municipal e ESLint.
- **Runner de capacidade:** adicionado perfil `--execute-read-only`, sem fixture, chave, token, POST ou filtro amplo; percorre páginas e exportação limitada por município/categoria, confirma alias/deployment e aborta em Challenge/429. Sete testes do runner, ESLint, `node --check` e `git diff --check` passaram. O preflight read-only desta sessão recebeu Challenge e encerrou antes de iniciar qualquer carga; não houve tentativa de contornar WAF. Nenhuma medição de 50 sessões foi produzida.
- **Preservação:** os blobs no índice de `docs/api-contratos.md`, Plano 13 e README do índice mantiveram, respectivamente, `9368fa83212c7a8312d65303b9120cf31276835d`, `6566ed9e49110616ab8cc6d4785a3913358e363f` e `a6543ac367d3c2f095feb1c3310134555f839a4b`.
- **Estado:** mudanças locais aguardam a validação integrada e publicação. Restam provar as jornadas atualizadas no deployment, obter conteúdo público legítimo para a demonstração, executar o ciclo de foto no alvo autorizado e medir 50 sessões pela aplicação sem reduzir Bot Protection. As tarefas foram encaminhadas ao fechamento por fatias; nenhuma delas é declarada GO por esta anotação.

### Validação integrada local — 24/11/2026, 10:27 BRT

- `npm test`: 61 arquivos, 626 testes passaram. `npm run db:test` passou em todas as migrations/contratos existentes. `npm run typecheck` passou; ESLint dirigido foi executado por task em todos os arquivos de código alterados e não reportou erros.
- `npm run build` com `scripts/ci/build-data.mjs` ativo em `127.0.0.1:54321`, `VERCEL_ENV=development` e chaves sintéticas: exit 0, 51 páginas. Os logs 503 de health/configuração continuam esperados porque a fixture de build só implementa views e não health; não são sinal de Production indisponível. Encerrei a fixture e confirmei a porta livre.
- O runner GET-only foi executado no alias/deployment atual com zero escritas e abortou no preflight por Challenge; nenhuma fase de carga foi iniciada. Portanto, a capacidade ponta a ponta de 50/60 sessões continua não comprovada.
- Os três blobs staged permanecem intocados. Nenhum segredo, variável, projeto Supabase, migration remota, dado Production, Storage, Bot Protection ou domínio foi alterado.

### Publicação progressiva — 24/11/2026, 10:29 BRT

- Commit seletivo `a1b01e5` (`fix: fecha fluxos MVP e runner GET-only`) enviado por fast-forward: `db435c6..a1b01e5`, `main` → `origin/main`. Os três documentos staged tiveram os mesmos blobs antes/depois e ficaram fora do commit; os demais diffs do checkout também permaneceram fora.
- Vercel criou `dpl_6xdKpXhEkN21enesmWTV1fZRc4NS`, Production, `READY`, alias `observatorio-go.vercel.app`; a CLI reportou build de 24,8 s. Em navegador normal do Codex, a home atual carregou com o novo texto dos indicadores públicos, lista/mapa, catálogo municipal e estado vazio esperado. Nenhum formulário foi enviado.
- O deployment confirma publicação do SHA após o push, mas as jornadas recém-corrigidas ainda precisam de uma prova funcional integrada no runtime. Continuam pendentes o conteúdo legítimo ou uma fixture de demonstração explicitamente autorizada, o ciclo de fotos autorizado e a capacidade ponta a ponta sustentada.
### Jornadas integradas no staging — 24/11/2026, 10:37–10:40 BRT

- **Fotos:** o build local em loopback conectado ao staging comprovou upload sintético, stripping do EXIF, revisão AAL2 com alt/checklist, publicação, remoção das cópias e limpeza do órfão. A execução confirmou zero vínculos/objetos/relatos públicos/tokens da fixture; conta e papel temporários foram excluídos. Permaneceram quatro eventos históricos de auditoria. O cache de uma URL anteriormente visitada ainda não teve TTL medido. Fotos seguem desligadas em Production.
- **Participação e moderação:** o runtime local conectado ao mesmo staging comprovou “também me afeta” (0→1, retry idempotente e terceiro 429), denúncia e resposta (202 idempotente, terceiro 429, item único por fila), revisão AAL2, resposta pendente privada e resposta aprovada sem contato/hash. A retirada pelo titular revogou o token e ocultou conteúdo; a limpeza exata removeu denúncia, resposta e conta fictícia. O pós-check encontrou zero dados ativos e cinco eventos de auditoria preservados.
- **Validação do manager:** npm test -- src/lib/registro/fotos-staging.test.ts (5 testes), ESLint direcionado, npm run typecheck e git diff --check passaram. Uma consulta supabase db query --read-only independente para a ocorrência de participação confirmou zero público, token, denúncia, resposta, confirmação e imagem, com cinco eventos históricos. As jornadas são contra staging, não contra Vercel Production.
- **Lacunas que seguem:** ensaio Vercel→Supabase de 50 sessões por 30 minutos ainda não foi comprovado; runner HTTP direto encontra Challenge e nenhum bypass será feito. Production permanece sem relatos públicos após a retirada solicitada das duas fixtures; não criei outra fixture. Fotos continuam desligadas em Production. Nenhuma variável, deployment, Production, migration, domínio ou chave foi alterada nesta rodada.
### Soak de 50 sessões em browser — 24/11/2026, 10:55–11:25 BRT

- O alias Production confirmou o deployment `dpl_6xdKpXhEkN21enesmWTV1fZRc4NS`. Mantive 50 abas de navegador abertas por 30 min 27 s, distribuídas entre home, lista, municípios, detalhe municipal, dados e exportação/API filtrada. Não enviei POST nem usei fixture ou chave.
- Em 60 ondas, recarreguei 10 abas simultaneamente a cada ~53 s: 600 navegações concluídas, todas no host esperado; zero falhas, redirecionamentos externos ou Challenge. Isso é uma sessão de browser com 50 abas e pausas humanas simuladas; não são 50 máquinas/redes independentes. Só 10 recargas foram concorrentes em cada onda, e todas as abas compartilham a sessão/cache do mesmo browser.
- A medição por aba das últimas 100 navegações deu p95/p99: home 0,584/0,647 s (n=20), `/problemas` 1,469/1,870 s (n=20), `/municipios` 0,468/0,520 s (n=20), `/municipios/goiania` 0,355/0,414 s (n=20), `/dados` 1,550/1,550 s (n=10), API filtrada 0,221/0,221 s (n=10). O instrumento mede do comando de recarga ao retorno do browser, não Navigation Timing/HTTP puro.
- Um dos tempos agregados de onda foi 6,638 s, embora as chamadas individuais da onda seguinte fossem rápidas. Preservei esse pico como outlier do controle do browser; não houve falha de navegação. O cruzamento posterior dos logs da Vercel no intervalo exato encontrou 9.995 requisições: 1.306 HTTP 200, 8.689 HTTP 304, todas `wafAction=allow`, e nenhuma resposta HTTP 400 ou superior. A consulta cobriu 16 janelas consecutivas sem intervalos excluídos; inclui assets e não equivale às 600 navegações do browser. O detalhe está em [17-ensaio-carga.md](17-ensaio-carga.md).
- **Limite do aceite:** o ensaio é evidência positiva de navegação somente leitura no alias por 30 min com 50 abas abertas e requisições em ondas de 10. Não comprova 50 clientes isolados fazendo requests simultâneos por 30 min, carga mista de cadastro/participação/admin, telemetria de conexões/CPU do Supabase ou ausência de dados de outros perfis. Não declarar esses pontos como medidos.

### Dados de demonstração gerados — validação local em 24/11/2026

- A migration `027_dados_gerados.sql` adiciona a marca `gerado` e filtra registros sintéticos das views por padrão. O seed cria 1.758 relatos identificados como `[GERADO]`; as views só os incluem com o cabeçalho `x-modo-gerados: 1`, que o modo admin controla. O seed de remoção e os testes de idempotência também estão no checkout.
- `npm run db:test` passou, incluindo migration 027, seed/idempotência com 1.758 relatos e remoção; `npm test -- src/lib/modo/modo.test.ts` passou (6 testes). Nenhum seed ou migration foi aplicado remotamente, e não houve alteração de Production nesta validação.
- `npm run typecheck` e ESLint dirigido nas peças do modo passaram. O build local com fixture vazia gerou 52 páginas; o scanner passou com marcadores sintéticos para `SUPABASE_SECRET_KEY` e para o valor compartilhado por `SUPABASE_SERVICE_ROLE_KEY`/`MODO_ADMIN_SEGREDO`. Os avisos 503 são do endpoint de health, que o fixture de build não implementa. Encerrei o servidor fixture e confirmei a porta 54321 livre.
- **Não é aceite de conteúdo da demonstração:** o modo ainda não foi verificado integrado no runtime publicado, e o seed ainda não foi aplicado em um ambiente remoto. O último estado lido de Production continua sem relatos públicos. A ativação de conteúdo sintético público permanece fora desta rodada.

### Smoke do runtime Vercel — 24/11/2026

- A CLI Vercel confirmou o deployment Production `dpl_BC9ErpzBgYXuZywVu4y3y6NWFWje` em `READY`, com alias `https://observatorio-go.vercel.app`. O `inspect` não expôs o SHA de origem. `main`/`origin/main` estão em `43914f9`, cujo pai `0ab350a` contém a nova home, busca e mapa; o deployment foi criado às 13:15:25 BRT, depois de `0ab350a` e antes do commit documental `43914f9`.
- Em navegador Brave normal, a home abriu sem login ou aviso de ambiente, com a experiência nova de busca/mapa. O estado vazio mostra zero relatos públicos. `/registrar` abriu sem conta, exibiu as 246 opções municipais, o aviso de publicação imediata e o link privado para acompanhamento.
- Não enviei formulário nem fiz qualquer escrita em Production. O smoke prova acessibilidade das páginas e dos estados iniciais, não a jornada completa de cadastro nem a presença de conteúdo para a demonstração.

### Publicação da redução de latência em participação — 24/11/2026

- O commit seletivo `f748ba4dc1e3f242f35132fb1735d4f65e2f2767` foi enviado por fast-forward de `main` para `origin/main`. Incluiu somente a rota `/api/afeta`, o componente e os testes dirigidos; os três documentos já staged mantiveram seus blobs e ficaram fora do commit.
- A Vercel criou o deployment Production `dpl_C991QK4deChC7jMgMJiUk9T5wrhH`, estado `READY`, com alias `https://observatorio-go.vercel.app`. O `inspect` não expõe o SHA de origem, então a relação com `f748ba4` é inferida pela criação automática logo após o push, não por um campo de SHA no deployment.
- Em navegador normal, a home abriu sem login ou aviso de ambiente. O estado continua vazio, com zero relatos públicos. `/registrar` abriu sem conta na etapa 1 de 4, listou os municípios e exibiu o aviso de que o texto será público; não enviei formulário nem fiz escrita em Production.
- A campanha de repetição do perfil misto de 50 sessões começou às 21:15:06 BRT no runtime local ligado exclusivamente ao staging `hvekgzxuciyewtybwads`. Ela mede a versão que removeu a leitura agregada redundante do POST; o resultado e a limpeza serão registrados após o encerramento.

### Conferência read-only da fila para relatos publicados — 24/11/2026

- No projeto Supabase Production confirmado `acxcqtknxjiwopdtjxoc`, uma consulta somente leitura ao catálogo confirmou que a definição efetiva de `public.admin_pagina_fila` contempla os filtros `publicado` e `removido`. Isso comprova que a função remota pode localizar relatos já publicados para a fila administrativa.
- `supabase migration list --remote=acxcqtknxjiwopdtjxoc` retornou histórico vazio; portanto, não uso o ledger para afirmar que a migration local 026 foi registrada/aplicada. A evidência é o contrato efetivo da função, não o histórico de migrations.
- Não consultei linhas de relatos, não chamei a RPC administrativa e não fiz alterações em Production. Esta checagem não substitui o E2E AAL2 de remover um relato publicado no runtime Vercel.

### Carga mista sustentada de 50 sessões — 24/11/2026

- A repetição de 30 minutos no staging passou os limites de erro, latência e limpeza: 50 sessões por 1.800,6 s; 5.855 chamadas medidas ao aplicativo; zero erros HTTP/backend; nenhuma rota fora do p95/p99 definido; seis retiradas auditadas e seis participações encerradas. Denúncia: p95 1.117 ms/p99 1.941 ms. “Também me afeta”: p95 1.203 ms/p99 2.352 ms. A rota AAL2 mais lenta no p99 foi detalhe, 3.249 ms.
- A causa concreta do p99 anterior de denúncia (6.138 ms) era uma chamada sequencial `triagem_sinais` sem consumidor em denúncia/resposta. Removê-la reduziu a espera; a mesma função continua no cadastro, onde os sinais são usados. Os 31 testes direcionados, ESLint e typecheck passaram.
- Uma execução anterior foi interrompida pelo fim da sessão de terminal e deixou seis fixtures temporárias no staging. Elas foram confirmadas por IDs exatos e pelo marcador sintético único, fechadas/removidas com AAL2, e os tokens foram revogados. A conferência SQL posterior encontrou seis relatos removidos e seis eventos preservados, sem token, confirmação, denúncia, resposta ou imagem ativos.
- Este ensaio mediu Next local conectado ao staging. Não equivale a 50 clientes simultâneos pela Vercel Production, e não mede 60 sessões, redes independentes ou pico de CPU/conexões. Os resultados completos, a amostra por rota e as limitações estão em [17-ensaio-carga.md](17-ensaio-carga.md).
- O checkout segue com as alterações locais ainda não publicadas. O smoke Vercel de leitura e o soak anterior de 50 abas são evidência de navegação, não validam a nova rota nem a carga mista no alias.

### Saúde e entrada administrativa no deployment atual — 24/11/2026, 23:12 BRT

- `main` e `origin/main` apontavam para `f1fd1acfdf8a489d42bceac8625eb3764b653860`. A CLI Vercel vinculou esse SHA ao deployment Production `dpl_FhNMpJp7qA7hS7bYeZaJhJ1rH3AK`, `READY`, no alias `observatorio-go.vercel.app`.
- Em navegação normal e sem sessão administrativa, `/api/saude` exibiu `{"aplicacao":"ok","banco":"ok","origem_confirmada":true}`. `/admin` exibiu o formulário de login com a exigência de MFA TOTP/AAL2 antes de qualquer entrada de credenciais. O controle do navegador respondeu em 788 ms da navegação até a captura da tela do console, uma observação pontual.
- Os logs do mesmo deployment registraram `GET /api/saude` 200 e `GET /admin` 200 às 23:12:09 e 23:12:14 BRT, seguidos pelo `GET /api/admin/auth/session` automático com 401 esperado às 23:12:15. As três requisições receberam `wafAction=allow`. A sessão foi encerrada na tela de login. Todas as verificações foram de leitura.
- O relatório da jornada pública confirma a retirada prévia das duas fixtures autorizadas em Production. A evidência do deployment atual cobre saúde do banco e entrada administrativa desautenticada. Para demonstrar moderação e participação ponta a ponta nesse alias, ainda é necessária uma sessão administrativa AAL2 e um relato elegível autorizado para a demonstração. O ensaio misto de 50 sessões foi concluído no staging. A coleta de fotos permanece desativada em Production até a aprovação operacional.
### Isolamento do modo de demonstração — 24/11/2026

- A migration 027 exige a credencial de servidor e o sinal interno para incluir relatos gerados. O PGlite reproduziu a leitura indevida por visitante e a escrita de participação antes da correção. Depois, anon e authenticated ficaram restritos a relatos reais mesmo com o sinal de demonstração. A chave pública continua sendo usada nas leituras comuns. Leituras de demonstração usam a chave do servidor, sem armazenamento de resposta no cache.
- O detalhe gerado exige a autorização do mesmo interruptor usado pela home e pela lista. Metadados e imagem de compartilhamento consultam somente o catálogo público. O detalhe mostra o selo de ficção e oculta as ações de acompanhamento e participação. O banco recusa participação pública e edição do relato da demonstração. O teste do banco confirmou 1.758 relatos gerados, seed repetível e remoção seletiva.
- A ativação tem escopo de navegador e depende de um segredo dedicado de demonstração configurado em `MODO_ADMIN_SEGREDO`. Antes da apresentação, abra `/demonstracao` e informe o código dedicado no formulário. O navegador envia o código no corpo do POST e volta para a home sem parâmetros. Use a faixa de dados fictícios para alternar ou encerrar a sessão. Ativação, alteração e saída exigem a mesma origem. Uma nova sessão continua mostrando somente os dados reais. Use um código próprio para demonstração, separado das credenciais Supabase.
- O modo precisa do schema 027, de uma credencial de servidor configurada e do seed no projeto de demonstração confirmado. Esses pré-requisitos remotos continuam pendentes. Nesta fatia passaram 55 testes direcionados, `db:test` e typecheck. O ESLint direcionado registrou zero erros e um aviso preexistente de `<img>`. A validação integrada do build e do runtime fica com o manager.

- A ativação e os controles da sessão passaram em testes direcionados de POST, origem, segredo inválido, parâmetros antigos por GET, cookies e saída. O formulário de ativação envia código no corpo, e a resposta usa redirecionamento fixo, `no-store` e `no-referrer`.

### Validação integrada do modo de demonstração — 24/11/2026, 23:28 BRT

- A suíte completa passou: 72 arquivos e 677 testes. `db:test` passou incluindo isolamento, idempotência e remoção dos 1.758 registros gerados; `typecheck` passou; `lint` terminou com zero erros e o aviso preexistente de `<img>` em `opengraph-image.tsx:17`.
- `npm run build` passou com a fixture vazia local em `127.0.0.1:54321` e gerou 54 páginas. O bundle público passou no scanner com marcadores sintéticos de `SUPABASE_SECRET_KEY` e `MODO_ADMIN_SEGREDO`. Os logs 503 de health/configuração são do fixture, que não implementa health; não significam falha de Production. A porta 54321 foi liberada.
- A validação integrada encontrou o novo `POST /api/demonstracao` ausente do inventário de contratos; a entrada foi adicionada e o teste de sincronização passou. Os blobs staged de `docs/api-contratos.md`, Plano 13 e índice permaneceram preservados.
- Consulta SQL `READ ONLY` no ref Production confirmado `acxcqtknxjiwopdtjxoc`: zero relatos e imagens nas views públicas; a coluna da migration 027 ainda não existe. Não apliquei migration, seed nem configuração Vercel. A tela do modo demo só será habilitada após preparar essa operação no alvo confirmado.
- Estado de publicação no início desta validação: `main` e `origin/main` em `f1fd1acfdf8a489d42bceac8625eb3764b653860`; deployment Production `dpl_FhNMpJp7qA7hS7bYeZaJhJ1rH3AK`, `READY`. Nenhum commit, push, migration ou seed foi feito nesta validação.

### Ativação remota dos dados gerados — 24/11/2026, 23:42 BRT

- **Migration e seed aplicados no Supabase Production confirmado** `acxcqtknxjiwopdtjxoc`, região `sa-east-1`. A consulta `supabase db query --remote=acxcqtknxjiwopdtjxoc --read-only` confirmou 1.761 ocorrências no total: 1.758 geradas e zero relatos reais publicados. As três linhas restantes são tombstones históricos; nenhum conteúdo real foi criado ou alterado nesta operação.
- **Chave do modo de demonstração:** `MODO_ADMIN_SEGREDO` está configurada como Secret no escopo Production da Vercel. O valor fica no arquivo privado ignorado `observatorio-privado/mvp-demo-code.txt`; nunca registrar o conteúdo em documentação, terminal/log público ou chat. A variável foi criada depois do deployment `dpl_H7Gisk5NUgoEbPqc7xMUacQxPnC3`, então o runtime desse deployment ainda não comprova que o segredo foi carregado. O próximo push em `main` deve gerar um novo deployment automático e recolher a variável.
- O deployment observado `dpl_H7Gisk5NUgoEbPqc7xMUacQxPnC3` está `READY` e atende `https://observatorio-go.vercel.app`, mas ainda não contém a ativação do segredo recém-configurado. Não declarar a jornada remota do modo demonstrativo concluída até verificar o deployment criado após o push e confirmar, sem expor o segredo, que `/demonstracao` habilita a sessão e que `/api/dados` retorna conteúdo fictício apenas com o cookie autorizado.
- O GET público sem sessão deve continuar mostrando somente dados reais (estado atual: zero relatos). `FOTOS_HABILITADAS` permanece desligada em Production. O ensaio sustentado misto de 50 sessões foi feito em staging; o soak de Production foi navegação somente leitura com 50 abas e ondas de 10, não prova 50 clientes independentes nem carga mista na Vercel.

### Resultado do smoke do modo de demonstração — 24/11/2026, 23:47 BRT

- O commit `5f397c6def7d2a2f1bb2f1a58d7126473adbccd8` está em `main` e `origin/main`. A CI do GitHub, run `45534993082`, concluiu `success`. A Vercel criou o deployment Production `dpl_EHH9jajsfyKVv4sjXNXfXH8hvQJU`, `READY`, para `https://observatorio-go.vercel.app` após `MODO_ADMIN_SEGREDO` ter sido configurada.
- O smoke programático foi interrompido no primeiro GET de `/api/dados`: o Vercel WAF respondeu `429` antes da jornada. O segredo não foi enviado, o POST de ativação não foi executado e não houve escrita ou alteração remota nesta etapa. Não tentei contornar o WAF.
- **Estado do aceite:** deployment e dados gerados estão prontos, mas a leitura normal e a ativação autorizada não foram verificadas no runtime por causa do bloqueio do WAF ao cliente automatizado. O modo de demonstração permanece **NÃO VERIFICADO E NÃO GO** até um smoke por navegação normal permitida confirmar a resposta pública sem sessão e a sessão demo com o rótulo visível. Não afirmar que o modo foi ativado.

### Smoke de navegador normal — 24/11/2026, 23:51 BRT

- No Brave, `GET https://observatorio-go.vercel.app/api/dados` sem sessão retornou HTTP 200 com `total_linhas=0`; a página `/demonstracao` abriu sem Challenge e mostrou o formulário de acesso. Isto confirma a leitura pública real-only e a disponibilidade da tela de ativação no deployment.
- A sessão não foi ativada: a ferramenta CUA disponível não oferece leitura de arquivo local nem transferência segura do segredo para o formulário. Não expus o código como argumento da automação, não usei clipboard por fora da ferramenta e não houve POST. O código permanece em `observatorio-privado/mvp-demo-code.txt`.
- **Estado atualizado:** a metade pública do smoke passou; a home com cookie autorizado, a presença dos relatos gerados e o desligamento da sessão continuam sem comprovação. O Plano 17 permanece **NÃO GO** até esse ciclo ser concluído e também seguem os gates de fotos e carga conforme as limitações registradas acima.

### Correção dos metadados de relatos gerados e nova validação — 25/11/2026

- A inspeção do relato aberto anteriormente no modo de demonstração encontrou conteúdo do relato no corpo, mas título “Relato não encontrado”. A causa foi a divergência entre o render do corpo, que buscava o dataset gerado após verificar o cookie, e `generateMetadata`/`opengraph-image`, que consultavam somente o dataset público normal.
- Corrigido em `ff9924a76a2885e427d6eb1459e3d089d9ec90fe`: título, descrição e imagem social agora consultam relatos gerados somente quando a sessão de demonstração válida está ativa; relatos gerados recebem `noindex` e não recebem canonical público. O teste direcionado passou (11 testes); typecheck e ESLint direcionado passaram sem erros, com o aviso preexistente de `<img>`. A CI do mesmo SHA concluiu com sucesso em typecheck, lint, Vitest, PGlite, build com configuração pública dummy e scanner do bundle.
- O build local compilou e passou no typecheck, mas o prerender de `/municipios` parou porque `.env.local` não aprovava a origem de dados Production e não havia fixture local ativa. A CI executou o build com a configuração dummy prevista e passou. Não usei credenciais Production no build local.
- O push fast-forward atualizou `main` e `origin/main` para `ff9924a`; a Vercel criou o deployment Production `dpl_2Sxc2bwgyo25YYYynSUt5jxuoBqN`, `READY`, com alias `observatorio-go.vercel.app`. No smoke sem sessão deste deployment, a home abriu com zero relatos reais e `/demonstracao` exibiu o formulário. A sessão autenticada e o detalhe gerado ainda não foram repetidos neste SHA.
- `vercel env run` confirmou sem imprimir segredos: ref de Production coincide com `acxcqtknxjiwopdtjxoc`; publicação imediata, cadastro textual, participação protegida e “também me afeta” estão habilitados; `FOTOS_HABILITADAS=false`. Os três valores secretos que a CLI não exporta foram mantidos fora da saída.
- A leitura read-only pelos dois IDs exatos da jornada pública confirmou que as duas fixtures autorizadas anteriormente já estão removidas: zero ativas, zero tokens e dois eventos de auditoria preservados. Nenhuma nova fixture foi criada nesta rodada.
- A rodada de rajadas está detalhada em [17-ensaio-carga.md](17-ensaio-carga.md): cinco ondas de 50 navegações no deployment anterior `dpl_ABdZMfXy4ti9Fmpz3dNRcLti8zRP`, 275 navegações em 75,3 s, todas permitidas pelo WAF e sem 429/5xx. A duração foi medida no controle do navegador, não como latência HTTP individual. Não equivale a 50 sessões independentes por 30 minutos.
- **Estado permanece PARCIAL / NÃO GO.** Faltam comprovação da sessão de demonstração no deployment atual, jornada administrativa AAL2 no alias com conteúdo sintético isolado, ciclo de fotos em Production (coleta segue desligada até o gate operacional), e capacidade ponta a ponta sustentada por 30 minutos no endereço Vercel. O cenário misto de 50 sessões no staging e as leituras de Production continuam evidências separadas.

### Continuação integrada e evidência Production — 25/11/2026

- A revisão Production `14d0bc411c4c77764992d9902270fcb353da7b6e`, deployment `dpl_BpmTqQY2PaU8UfPQwUF9vfwnAWGQ`, foi confirmada como `READY` no alias atual. A jornada pública foi exercitada pelo navegador normal: formulário, consentimento explícito de publicação, envio sintético, aparição na home, abertura do detalhe e confirmação de “Também me afeta”. O detalhe apresentou título/descrição e metadados coerentes. A confirmação persistiu e a contagem apareceu como 1 após uma leitura completa posterior; o DOM não mostrou o novo total imediatamente durante a mesma sessão. Isso mantém o comportamento de atualização imediata sob observação, sem causa reproduzida que justifique mudança especulativa.
- O teste criou o relato estritamente sintético `OG-26-26C869BB` (`3ee3e5de-dace-40a4-af1a-bb1a8837b056`). A leitura exata confirmou 1 relato público, 1 token de acompanhamento, 1 confirmação e zero eventos de retirada. A aba de confirmação e o link privado não foram preservados. O agente verificou que a RPC de moderação exige sessão institucional de moderador ativo com AAL2; não há essa sessão autenticada no browser atual. **Não remover por SQL, não simular AAL2 e não registrar o token em texto.** A limpeza do relato recém-criado está pendente; as duas fixtures anteriores autorizadas continuam retiradas, com seus eventos preservados.
- A Vercel Challenge permaneceu ativa. O runner GET-only foi interrompido antes da rampa por HTTP 429 de Challenge em `/api/saude`. A telemetria de 30 minutos observou 141 GETs no alias (90 HTTP 200, 50 HTTP 304, 1 Challenge e zero 5xx), mas não informa concorrência nem latência individual. Portanto, **não é evidência de soak de 50 sessões na Vercel**. As campanhas sustentadas mistas de 50 e 60 sessões no staging e o soak somente leitura anterior no alias são evidências distintas; o critério de 50 sessões ponta a ponta segue aberto.
- A tela de entrada administrativa Production foi aberta sem sessão e exigiu MFA TOTP/AAL2. Nenhuma autenticação, mutação administrativa ou acesso a contato foi feito nesta passagem. A etapa de credenciais requer entrada no fluxo de login apropriado; qualquer mudança forçada de senha deve ser feita pelo responsável, sem automação.
- **Estado desta passagem: PARCIAL / NÃO GO.** Avançaram as provas públicas funcionais no deployment atual. Pendências ativas: retirar o relato sintético novo por fluxo de titular ou moderação AAL2 auditada; provar a sessão de demonstração no deployment atual; concluir uma medição Vercel que sustente o critério de 50 sessões/30 min sem contornar o WAF; decidir e cumprir o gate operacional/jurídico de fotos antes de habilitar coleta em Production. Nenhum teste geral local foi repetido porque a revisão não alterou código.

### Retomada AAL2 e remoção auditada — 26/11/2026

- A sessão operacional foi estabelecida no alias Production como `superadmin` com AAL2. Em “Publicados recentes”, a ocorrência sintética `OG-26-26C869BB` foi identificada por protocolo, título e UUID antes da mutação.
- A remoção usou a ação administrativa normal com código `fora_escopo` e justificativa de fixture de validação. A tela confirmou sucesso e o estado mudou para `removido`; a auditoria listou a ação `remover` no UUID exato às 17:25:41 UTC (14:25:41 BRT). O GET de navegação posterior ao detalhe retornou a página pública “Não encontramos o que você procurava”.
- Não usei SQL para alterar estado, não apaguei tombstone nem histórico e não removi outros itens `GERADO-*`. A ação fecha a pendência de limpeza auditada da fixture criada no E2E anterior; não fecha o ciclo titular/token nem significa exclusão definitiva.
- **Estado geral continua PARCIAL / NÃO GO.** A medição de 50 sessões por 30 minutos no caminho Vercel, a sessão de demonstração no deployment atual e o gate jurídico/operacional para fotos em Production continuam pendentes. A sessão admin expirou após a navegação pública, então ações administrativas adicionais exigirão novo login/MFA.

### Portão temporário de demonstração — 26/11/2026

- O portão de código já existente em `/demonstracao` atende a entrada compartilhada de avaliadores sem criar conta: `MODO_ADMIN_SEGREDO` ativa, por até 12 horas neste navegador, somente a leitura dos relatos fictícios e os controles da faixa de demonstração. Não concede sessão administrativa, acesso a contato, moderação ou leitura de dados privados; o console `/admin` continua exigindo usuário ativo e MFA/AAL2.
- A API agora redireciona à home tanto código ausente quanto inválido, sem criar cookies. O segredo continua aceito apenas no corpo POST same-origin e nunca na URL; os cookies seguem `HttpOnly`, `Secure` e `SameSite=Strict`.
- O teste foi escrito primeiro e falhou no comportamento anterior (403); depois da correção, os seis testes do handler passaram e o ESLint direcionado terminou sem erros. A alteração ainda é local e precisa ser publicada e confirmada no runtime antes de considerar a sessão de demonstração aprovada.
- A ativação Production continua manual: o responsável insere o código do arquivo privado `observatorio-privado/mvp-demo-code.txt` na página `/demonstracao`. O valor não foi lido nem enviado nesta execução.
- O commit `87b3260d21f8397930fdcae3c453c970439e562f` foi enviado a `main`; `origin/main` confirmou o mesmo SHA. A CI `45869808540` concluiu com sucesso, incluindo typecheck, lint, unit tests, PGlite, build com configuração dummy e scanner do bundle.
- No alias Production, um POST com código sintético inválido redirecionou para `/`; a home mostrou zero relatos reais e nenhum conteúdo/selo fictício. Isso verifica que o caminho publicado nega sessão sem o segredo. Não submeti o código válido; a ativação dos relatos gerados continua pendente.

### Sessão demo ativa e correção da página municipal — 26/11/2026

- O responsável inseriu o código na página `/demonstracao`. No mesmo navegador, o alias Production exibiu a faixa `Dados fictícios: LIGADOS`, 64 relatos no período da home, 1.620 no indicador geral, oito municípios e cartões marcados `[GERADO]`. A lista pública paginou relatos fictícios; o detalhe de `eab6e996-e901-41b6-8ecd-89a74a5d2dfd` mostrou o selo fictício, protocolo `GERADO-*` e descrição que declara não representar situação real. O detalhe não revelou contato, token ou dado de titular. A sessão compartilhada continua restrita à demonstração, sem poderes administrativos.
- A navegação revelou uma divergência real: Goiânia e Águas Lindas tinham cartões gerados na lista, mas suas páginas municipais diziam que não havia acompanhamento. A causa era a decisão antecipada baseada somente no agregado real (`obterMunicipio(slug)`); ela retornava antes de a página resolver o cookie e incluir os relatos gerados.
- `src/app/municipios/[slug]/page.tsx` agora mantém a busca pública e o 404 antes de `Suspense`, e resolve o modo sob a fronteira dinâmica. Só quando o cookie válido ativa demonstração e o agregado daquele município tem relatos gerados a página mostra a lista; visitantes sem sessão e municípios sem relatos continuam no estado anterior. O teste de regressão primeiro falhou no comportamento anterior e, depois da implementação, passaram os quatro testes do arquivo, ESLint direcionado, typecheck e `git diff --check`.
- A correção municipal ainda é local, não publicada. Depois do push, confirmar Goiânia e Águas Lindas no alias tanto com sessão demo quanto sem ela. Isso não fecha o aceite de carga Vercel, fotos em Production ou GO geral.

### Runtime da sessão demo e publicação da correção municipal — 26/11/2026

- O commit `211f035b1e4c1d259de092931720a0e1882e7b02` foi enviado em fast-forward para `main`; `origin/main` aponta para o mesmo SHA. A CI `45878769789` terminou com sucesso. A verificação dos hashes staged confirmou que os três documentos preexistentes permaneceram intactos.
- Na sessão de demonstração ativada pelo responsável, o alias Production mostrou `157 relatos nos indicadores públicos` e cartões `[GERADO]` em `/municipios/aguas-lindas-de-goias`, após a atualização da página. Isso confirma a correção municipal já publicada no runtime; o commit foi seguido pela CI aprovada.
- A página `/dados` mostrou o selo `Dados gerados (fictícios)`, total de 1.620 relatos, oito municípios e tabelas coerentes por categoria, município, mês e situação. O painel ainda informa que indicadores oficiais externos estão em preparação, sem conexão com IBGE, INEP ou DataSUS.
- A sessão demo válida foi confirmada somente nesse navegador. O portão continua liberando dados fictícios por 12 horas e não autentica o painel administrativo nem restringe a navegação pública sem sessão. Não foi feito novo ciclo de escrita nesta verificação.
- **Estado geral continua PARCIAL / NÃO GO.** O aceite de 50 sessões mistas pelo caminho Vercel e a decisão operacional/jurídica para fotos em Production seguem pendentes. As medições existentes no staging e o soak somente leitura no alias não substituem o primeiro; a coleta de fotos continua desligada.

### Portão temporário para o site inteiro — 26/11/2026

- A sessão demo já não serve apenas para alternar dados fictícios: enquanto `MODO_ADMIN_SEGREDO` válido existir em Production, as páginas e APIs do domínio Vercel exigem o cookie HMAC criado pelo formulário. Sem cookie, a home apresenta a tela do código; páginas redirecionam para a home e APIs retornam 401 JSON. A página de entrada e seu POST ficam disponíveis, e o cron mantém sua autenticação Bearer própria.
- O código compartilhado libera navegação pública e dados fictícios por 12 horas naquele navegador. Não libera fila, contatos nem moderação: `/admin` ainda verifica usuário e AAL2. Em Preview segue valendo Basic Auth; desenvolvimento local não recebe esse gate.
- Para encerrar esse bloqueio temporário depois da demonstração, retirar `MODO_ADMIN_SEGREDO` de Production. A proteção cobre o domínio e as APIs Next; não revoga acesso direto às views públicas no host Supabase, cujos dados foram projetados para publicação.
- Testes direcionados em `src/proxy.test.ts`: 21 passaram, incluindo home, páginas, APIs, cookie válido/adulterado, entrada, cron, Preview e configuração ausente. ESLint, typecheck e `git diff --check` passaram. A nova versão ainda precisa ser publicada e confirmada no navegador com a sessão demo ativa.

### Atualização do estado do MVP após ensaio Production — 26/11/2026

- A execução atual substitui os estados remotos antigos desta matriz quando há evidência mais recente. O checkout e `origin/main` avançaram para `05297e9b309522730e183145a680fa3e56ee6023`; a CI `45920644763` passou, e o deployment Production `dpl_6X9nj4i2mCuCg6Z5fosfTVoankUT` está `READY` no alias existente.
- Cadastro/publicação textual, listagem, detalhe e acompanhamento privado foram demonstrados no alias com o relato sintético `OG-26-558176CE` (`597913f3-f4ff-4371-a9bb-773ca2eae56f`). O relato continua publicado e sem dados pessoais. Uma confirmação “Também me afeta” está persistida. A repetição deduplicada no runtime manteve a contagem em 1; a lógica de incremento após inserção nova está incluída na versão publicada e foi validada localmente nos testes, mas não foi reproduzida numa nova gravação Production nesta retomada.
- A denúncia e o direito de resposta continuam sem submissão no runtime Production; a presença dos formulários não é considerada prova de jornada completa. A fila administrativa Production foi usada para a retirada auditada de outra fixture via RPC AAL2, mas a interface administrativa Production e as ações de atualizar situação/publicar resposta não foram demonstradas ponta a ponta.
- O ciclo completo de fotos foi aprovado no E2E de staging com remoção de EXIF e limpeza. `FOTOS_HABILITADAS=false` permanece em Production até a aprovação jurídica/operacional documentada.
- A evidência de 50 sessões simultâneas não é critério de conclusão deste goal. O ensaio disponível de 50 abas em Production usou o mesmo perfil/cookie; registrar seus limites sem declarar capacidade para clientes independentes ou escrita mista.
- A API de `/api/afeta` agora retorna `{confirmacao,nova_confirmacao}`; `nova_confirmacao` reflete o booleano do RPC e permite atualização imediata sem consulta extra. A documentação canônica `docs/api-contratos.md` está staged e foi preservada sem edição; atualizar essa tabela quando puder ser trabalhada sem alterar conteúdo staged.
- Próximas frentes independentes: demonstrar submissão de denúncia e resposta com conteúdo sintético; demonstrar moderação correspondente por sessão administrativa autorizada; completar a conferência integrada das jornadas no alias; reconciliar os contratos quando `docs/api-contratos.md` deixar de estar staged. A pendência jurídica de fotos não deve impedir essas frentes.

### Retomada dos E2Es administrativos em staging — 26/11/2026

- O E2E `--console-mvp` passou no staging confirmado usando fixture local, sessão fictícia AAL2 e credenciais públicas Turnstile somente no processo. Duas ocorrências foram submetidas às ações em lote, uma versão obsoleta produziu 409, notas internas permaneceram fora das views públicas, contato foi lido por ação auditada, mescla/equipe/auditoria foram exercitadas e as duas ocorrências foram removidas. A limpeza confirmou zero conteúdo nas views públicas, três atualizações append-only retidas e remoção da equipe/conta Auth temporárias.
- A correção do runner substitui a exigência inadequada de HTTP 404: Next pode transmitir `notFound()` com HTTP 200. A asserção exige o HTML de página não encontrada e ausência do marcador sintético quando o status é 200, mantendo também a verificação das views públicas. O código funcional da aplicação não foi alterado nesta correção.
- O E2E `--fotos-mvp` também passou no staging: ciclo de envio, EXIF removido e limpeza de Storage confirmada; conta e equipe fictícias removidas. Nenhuma configuração ou dado de Production foi alterado, e `FOTOS_HABILITADAS=false` continua em Production.
- O contrato vigente de `POST /api/afeta` foi registrado no adendo [api-contratos-mvp-17.md](../../api-contratos-mvp-17.md), sem editar o `docs/api-contratos.md` já staged. A contagem de participação no runtime foi previamente observada como persistida; a repetição deduplicada manteve o total em 1.
- Este resultado encerra as verificações E2E de staging para console, moderação e fotos. Ainda falta uma rodada integrada final após esta atualização do runner e comprovação no runtime publicado dos envios de denúncia e direito de resposta e de seu tratamento administrativo. A coleta de fotos em Production permanece corretamente desligada até a aprovação do gate jurídico/operacional documentado; isso não impede as demais jornadas.

### Validação integrada e participação pública no alias — 27/11/2026

- No relato já publicado e identificado como sintético, `OG-26-558176CE`, a página Vercel aceitou uma denúncia `outro` marcada `[DEMO-E2E-20261127]` e exibiu “Envio recebido para revisão.”. Também aceitou um direito de resposta de demonstração, associado a `Equipe fictícia de teste` e a um contato reservado `example.invalid`; a página confirmou recebimento para revisão.
- Após recarregar o detalhe publicado, o texto da resposta continuou ausente e o cabeçalho informou que ainda não há resposta oficial. Isso comprova que a resposta pendente não foi exposta pela projeção pública. A decisão administrativa Production sobre os dois itens ainda não foi feita; a aba `/admin` exibiu o formulário de login e exige credenciais e MFA/AAL2. Os itens pendentes são sintéticos e não contêm dados de pessoas reais.
- Validação local integrada da revisão: `npm test` passou em 72 arquivos/693 testes; `npm run db:test` passou; `npm run typecheck` passou; `npm run lint` terminou com zero erros e o aviso preexistente de `<img>` em `src/app/problema/[id]/opengraph-image.tsx`; ESLint direcionado e `node --check scripts/e2e-admin-staging.mjs` passaram; `git diff --check` passou; `npm run ci:check-public-bundle` passou com marcadores dummy.
- O primeiro `npm run build` terminou com falha no prerender de `/municipios` porque a configuração local sem origem aprovada bloqueia corretamente chamadas de dados. Repeti com a fixture da CI confirmada por HTTP 200 e `[]`, `VERCEL_ENV=development` e chaves dummy; o build terminou com código 0 e gerou 54 páginas. Os logs 503 de health/banco pertencem à fixture vazia, que não implementa esses endpoints. Ela foi encerrada e a porta `54321` ficou livre.
- O deployment existente antes destas alterações de documentação/correção de runner era `dpl_FWAcpJdpL7weVeYxt6hSSL8MnEiP`, `READY`, no alias `observatorio-go.vercel.app`, sobre o commit `bf09cd9`. A publicação dessas alterações e a conferência do deployment correspondente ainda dependem do commit/push desta revisão.
- `docs/api-contratos.md` e os outros documentos que já estavam staged foram preservados; o contrato corrente de `/api/afeta` está registrado no adendo separado. A meta atual não exige afirmar capacidade para 50 sessões, conforme o objetivo ativo do goal.
- **Estado: PARCIAL.** O texto público, acompanhamento, “também me afeta”, envio público de denúncia/resposta, moderação administrativa em staging, remoção auditada em Production e ciclo de fotos em staging têm evidências. Falta revisar/decidir a denúncia e resposta no console Production com sessão AAL2 e confirmar no alias o deployment criado pelo push. Fotos continuam desligadas em Production até o gate jurídico/operacional.

### CI e deployment do runner atualizado — 27/11/2026

- O commit seletivo `9cedd5050ee44fc0f474ee490f1add072e1bb48d` foi enviado em fast-forward para `main`; `origin/main` confirmou o mesmo SHA. A CI `45923495153` concluiu `success`, incluindo typecheck, lint, 693 testes Vitest, PGlite, build dummy e scanner de bundle.
- A Vercel criou `dpl_HweC67h8kn6qzKBmEBXqB6M8cWjN`, `READY`, com alias `observatorio-go.vercel.app`. A revisão contém a correção do runner E2E, os registros operacionais e o adendo de contrato. Os fluxos públicos de denúncia/resposta foram exercitados no alias antes do push desta revisão; o código da aplicação não mudou neste commit.
- Os três documentos anteriormente staged mantiveram os blobs originais e ficaram fora do commit: `docs/api-contratos.md`, `docs/planos/servico/13-fechamento-go-mvp.md` e `docs/planos/servico/README.md`.
- Esta publicação confirma a entrega e o runtime do código, mas não fecha a revisão administrativa Production dos dois itens sintéticos pendentes. Essa revisão exige sessão administrativa válida com MFA/AAL2; a página aberta na aba de teste apresentou o formulário de login. Fotos continuam desligadas até aprovação do gate jurídico/operacional.

### Confirmação read-only das participações Production — 27/11/2026

- Uma consulta `supabase db query --remote=acxcqtknxjiwopdtjxoc --read-only` restrita ao UUID sintético do relato retornou `denuncias_abertas=1` e `respostas_pendentes=1`. A consulta não selecionou texto, contato ou outros relatos.
- Uma tentativa conjunta de contar também pela view `v_respostas_publicas` foi recusada pelo banco com `permission denied for function gerado_visivel`; não houve mutação. A consulta seguinte retirou a view e confirmou os dois registros pendentes diretamente pelas tabelas. A página pública recarregada não apresentou a resposta pendente.
- A denúncia e a resposta estão persistidas, mas ainda não foram resolvidas/revisadas pela interface administrativa Production. A próxima etapa requer reabrir o console `/admin` com uma sessão autorizada que complete MFA/AAL2. A autorização não será simulada por SQL nem substituída por uma chamada com chave privilegiada.

### Retomada: participação Production e ordem de validação — 02/12/2026

- O objetivo vigente mantém o MVP funcional como resultado; por orientação do responsável, a execução atual prioriza implementação e conclusão das jornadas. A bateria de testes, incluindo testes de sessões/carga, fica agrupada para o fechamento integrado. Não repetir agora baterias que já passaram. Esta decisão de sequência não reduz os critérios funcionais finais do objetivo.
- O checkout permanece em `main`, em `a46fa141c1c54e0d6185ab2c195d7e312725a2e1`, igual a `origin/main`. Os documentos `docs/api-contratos.md`, `docs/planos/servico/13-fechamento-go-mvp.md` e `docs/planos/servico/README.md` já estavam staged e foram preservados sem edição.
- A CLI autenticada da Vercel identifica a equipe `mercurygestoria-9113` e o projeto autorizado `observatorio-go`. `vercel inspect` confirmou o deployment `dpl_Hp4mX8vsq99hLmzCAvhgZ5RyDLwK` como `READY`, alvo Production, com o alias `observatorio-go.vercel.app`. A chamada automatizada de `/api/saude` recebeu HTTP 429 da página de Security Checkpoint da Vercel; isso não revela o estado do handler e não foi contado como validação da aplicação.
- A CLI Supabase lista `acxcqtknxjiwopdtjxoc` como projeto Production ativo. Em consulta agregada `--read-only`, limitada ao UUID sintético `597913f3-f4ff-4371-a9bb-773ca2eae56f`, o banco retornou `denuncias_abertas=1`, `respostas_pendentes=1` e `eventos_auditoria=0`. A consulta não selecionou texto, contato ou dados de outros relatos; nenhuma mutação foi feita.
- A revisão dessas duas participações ainda depende da interface administrativa autenticada com MFA/AAL2. Não substituir esse passo por SQL, chave privilegiada ou sessão simulada. Enquanto isso, permanecem concluídas as frentes independentes anteriormente evidenciadas; não houve alteração de código, banco, configuração Vercel ou deployment nesta retomada.

### Recuperação do acesso à demonstração — 02/12/2026

- O arquivo local `observatorio-privado/mvp-demo-code.txt` existe; seu conteúdo não foi lido nem copiado para esta documentação. O portão da página inicial rotula o campo como “Código de acesso” em “Dados de demonstração”; ele não aceita o TOTP do administrador.
- `MODO_ADMIN_SEGREDO` aparece no Vercel Production como `Hidden`. `vercel env run` informou que valores Secret de Production não podiam ser puxados e carregou `.env.local`; portanto, a presença local da variável não comprova que o valor corresponda ao segredo atualmente publicado. Nenhum segredo foi exibido ou alterado.
- Orientação operacional: tentar o código guardado no arquivo local no campo de demonstração. Se não for aceito, o responsável deve trocar `MODO_ADMIN_SEGREDO` em Production por um novo código e gerar um novo deployment; após liberar o site, o console `/admin` ainda exige a autenticação institucional e MFA/AAL2.

### Revisão AAL2 da denúncia e resposta sintéticas — 02/12/2026

- No alias Production, a interface confirmou sessão `superadmin` com AAL2. Foi aberto apenas o protocolo sintético `OG-26-558176CE` (`597913f3-f4ff-4371-a9bb-773ca2eae56f`), explicitamente marcado como fictício e sem dados pessoais.
- A denúncia `[DEMO-E2E-20261127]` dizia que não descrevia fato real nem acusava pessoa ou órgão; foi resolvida como `improcedente` pela fila autenticada. A resposta `[DEMO-E2E-20261127]` dizia que não representava providência real nem órgão; foi `rejeitada` com o motivo “Conteúdo sintético de demonstração; não descreve providência real nem representa órgão.”, para evitar publicação de uma resposta oficial fictícia.
- A interface mostrou a denúncia no filtro `Improcedente`, a resposta no filtro `Rejeitada` e os eventos `resolver_denuncia` e `resposta_rejeitar` na auditoria do console.
- Consulta Supabase `--read-only`, limitada ao mesmo UUID, confirmou `denuncias_abertas=0`, `denuncias_improcedentes=1`, `respostas_pendentes=0`, `respostas_rejeitadas=1`, `auditorias_denuncia=1` e `auditorias_resposta=1`. Nenhum texto, contato ou dado de outro relato foi consultado; não houve mutação direta no banco.
- A sessão operacional permitida atuou exclusivamente nesses itens sintéticos. A revisão funcional pública e administrativa no runtime está concluída para as jornadas descritas. A bateria integrada de testes, typecheck, lint e build é executada agora no fechamento, conforme a ordem autorizada pelo responsável; fotos permanecem desligadas em Production até aprovação do gate jurídico/operacional.

### Rodada integrada final — 02/12/2026

- `npm test`: 72 arquivos e 693 testes aprovados. `npm run db:test` passou em todas as migrations e checagens PGlite. `npm run typecheck` passou.
- `npm run lint` terminou com zero erros e um aviso existente de `<img>` em `src/app/problema/[id]/opengraph-image.tsx:20`.
- `npm run build` passou com a fixture vazia de CI em `127.0.0.1:54321`, `VERCEL_ENV=development` e chaves dummy, gerando 54 páginas. Os logs `503` de health/configuração são esperados: a fixture não implementa health e não consultou Supabase remoto.
- `npm run ci:check-public-bundle` passou com os marcadores dummy. `git diff --check` passou. A fixture foi encerrada e a porta 54321 ficou livre.
- Os testes de sessões/carga ficaram fora desta rodada por orientação do responsável. O objetivo ativo não exige declarar um patamar de concorrência.

### Origem do runtime e publicação final — 02/12/2026

- O commit `b20d01eba82f30b6453d6ae763a431b79b1a9fe8` foi enviado em fast-forward para `origin/main`; contém somente documentação do Plano 17. Nenhum arquivo de aplicação foi alterado depois do SHA de código `a46fa141c1c54e0d6185ab2c195d7e312725a2e1`.
- O painel Vercel confirmou o deployment `dpl_iXcbB6FZJGGKDgM5oTwjg6XaQJYv` como `READY` em Production, com alias `observatorio-go.vercel.app`. A origem Git exibida é `main` no commit de aplicação `a46fa141c1c54e0d6185ab2c195d7e312725a2e1`, que contém o código validado e já publicado. O commit `b20d01e` é posterior e apenas documental, sem mudança de runtime; não foi iniciado redeploy manual.
- A validação final do código local corresponde ao mesmo SHA `a46fa`; depois dela houve apenas alterações no Plano 17 e seu commit/push. Nenhuma migration, configuração remota ou código de aplicação mudou nesta documentação.
