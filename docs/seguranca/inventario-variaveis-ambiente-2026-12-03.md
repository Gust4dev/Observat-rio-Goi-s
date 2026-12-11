# Inventário de variáveis de ambiente

Consulta somente de nomes e referências no checkout e na Vercel. Nenhum valor foi registrado neste documento.

## Vercel: variáveis atuais

Projeto `observatorio-go`, equipe `mercurygestoria-9113s-projects`.

| Nome | Production | Preview | Consumidor confirmado |
|---|---:|---:|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Sim | Sim | Cliente Supabase do navegador, servidor e proxy; consultas públicas; rotas de relato; health check e ferramentas locais de staging. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sim | Sim | Cliente Supabase do navegador e servidor; chamadas públicas de PostgREST/Storage. |
| `NEXT_PUBLIC_SITE_URL` | Sim | Não | `metadataBase` do Next e links/canônicos públicos de relatos. Preview usa a origem da própria requisição. |

Consulta somente leitura repetida em 2026-12-08 com escopo explícito. Production continua expondo apenas esses três nomes; nenhum valor foi registrado e nenhuma variável foi adicionada, removida ou alterada na Vercel. A Production permanece sem Vercel Authentication/IP Bypass.

## Configuração local, CI e ferramentas

| Nome | Escopo observado no código | Decisão |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.example`, runtime e scripts | Manter; endereço público do projeto Supabase selecionado. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env.example`, runtime e CI | Manter; chave pública de cliente. |
| `NEXT_PUBLIC_SITE_URL` | `.env.example`, runtime Production e CI | Manter; metadados e URLs públicas. Não é exigida no Preview atual. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Edge Functions `excluir-conta` e `convidar-admin`; fornecidas/configuradas no projeto Supabase | Manter somente no runtime Supabase. A chave de serviço não entra em Vercel nem no bundle do site. |
| `SITE_URL` | Edge Function de convites | Opcional; define o destino de aceite de convite. Sem ela, Auth usa o Site URL configurado no Supabase. |
| `SUPABASE_SECRET_KEY` | Ferramenta local `scripts/limpar-quarentena.mjs` e marcador CI com valor fictício | Manter localmente para a reconciliação de fotos. |
| `SUPABASE_SERVICE_ROLE_KEY` | Runtime Supabase e marcador CI com valor fictício | Não entra na configuração Vercel. |
| `VERCEL`, `VERCEL_ENV` | Origem de requisição e fixture CI de build | Variáveis da plataforma e da fixture CI. |
| `NEXT_TELEMETRY_DISABLED`, `NEXT_BUILD_DIR`, `PGLITE_MODULE` | CI, scanner do bundle e executor PGlite | Controles de execução locais ou de CI. |
| `DADOS_DEMONSTRACAO` | Página pública de dados | Flag de apresentação sem função de autenticação. Ausente na configuração remota observada. |

## Consumidores retirados

- Bootstrap `superadmin` e fixture antiga: `ADMIN_BOOTSTRAP_EMAIL` e `ADMIN_BOOTSTRAP_PASSWORD`. O provisionamento de Dev segue pelo Supabase.
- Ciclos antigos de administração, fotos e carga: `TURNSTILE_SECRET`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_TEST_SECRET`, `NEXT_PUBLIC_TURNSTILE_TEST_SITE_KEY`, `TURNSTILE_TEST_TOKEN`, `FOTOS_STAGING_APP_URL`, `FOTOS_STAGING_ADMIN_TOKEN`, `HMAC_SEGREDO`, `ACESSO_STAGING_USUARIO`, `ACESSO_STAGING_SENHA`, `MVP_STAGING_MINUTES` e `MVP_STAGING_REGISTROS`. Os ciclos dependiam de rotas e ações administrativas retiradas do aplicativo.
- Ensaio da demonstração: `MVP_TARGET`, `MVP_PROJECT_REF`, `MVP_DEPLOYMENT_ID`, `MVP_DETAIL_ID`, `MVP_MUNICIPIO`, `MVP_CATEGORIA`, `MVP_PUBLISHABLE_KEY`, `MVP_DEMO_ACCESS_CODE`, `MVP_RAMP_MINUTES`, `MVP_SOAK_MINUTES` e `MVP_WRITE_COUNT`. Todos os perfis dependiam da sessão de demonstração retirada.
- `MODO_ADMIN_SEGREDO` era referência histórica e marcador opcional de CI. `NEXT_PUBLIC_SUPABASE_ANON_KEY` permanece somente em testes e documentação histórica.

A leitura de contrato com `npm run contrato:staging` continua disponível com a URL e a chave pública do projeto de staging. A validação de Auth, convites, TOTP e fotos privadas deve seguir os fluxos atuais no projeto não produtivo. Planos históricos registram as ferramentas usadas em cada época.
