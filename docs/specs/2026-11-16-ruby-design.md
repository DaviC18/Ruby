# Ruby — Documento de Design (Spec)

**Data:** 2026-11-16
**Autor:** Davi Curty (produto) · Claude (redação)
**Status:** Em execução (Fase 1). Revisado em 2026-11-18: npm, versões fixadas, regras do Drizzle 1.0, reaproveitamento do Mariana-Core (8.7), questão da agenda (13). Revisado em 2026-12-04: agenda por negócio (13). Revisado em 2026-11-30: automação de mensagens antes dos utilitários do Google; agenda interna como fonte da verdade (6.2, 6.4, 10). Revisado em 2026-12-07: landing page pública antecipada para a Fase 2 e atualizada a cada fase (6.8, 10).

> Legenda: itens marcados **[decisão do Davi]** foram definidos por ele. Itens marcados **[escolha do Claude]** foram propostos e aceitos em conversa ou são decisões menores tomadas na redação. Itens marcados **[a cargo do builder]** ficam livres para quem implementar.

---

## 1. Intenção e porquê

O Ruby é um **SaaS de automação de WhatsApp** para negócios locais e clínicas, integrado ao **Google Calendar, Google Meet e Google Planilhas**. O dono do negócio assina por mensalidade e o Ruby atende os clientes dele pelo WhatsApp, agenda, confirma, lembra e registra tudo — **sem o dono mexer um dedo nas respostas previsíveis**. [decisão do Davi]

- Modelo: o dono paga **mensalidade pelo serviço**; não compra um agente sob medida. [decisão do Davi]
- Referência de experiência: **Pierre** (web + app + WhatsApp). [decisão do Davi]
- Público: **qualquer negócio local ou clínica** (barbearias, cafeterias, lanchonetes, consultórios), sem nicho. [decisão do Davi]
- IA: entra **no futuro**, como plano superior, substituindo o menu guiado por compreensão de texto livre. [decisão do Davi]

## 2. Atores

| Ator | Onde usa | O que faz |
|---|---|---|
| **Dono (assinante)** | Sistema web (desktop/navegador); app mobile depois | Configura menu, automações, conexões; acompanha painel |
| **Cliente do dono** | Somente WhatsApp | Conversa com o Ruby, agenda, confirma, remarca |
| **Davi (operador da plataforma)** | Painel admin interno | Vê assinantes, planos, uso, erros |

O dono **não** conversa com o Ruby pelo WhatsApp na v1. [decisão do Davi]

## 3. Objetivos, não-objetivos e anti-objetivos

### Objetivos (v1)
1. Dono se cadastra sozinho, conecta WhatsApp Business (API oficial da Meta) e Google, monta o menu e começa a atender — sem ajuda do Davi.
2. Cliente agenda pelo WhatsApp via menu guiado; evento criado no Google Calendar (com Meet se online); linha registrada em planilha.
3. Automações por **modelos prontos e ajustáveis** (seção 6).
4. Painel mostra conversas, agendamentos, reuniões, registros em planilha e consumo do plano.
5. Cobrança recorrente via Stripe com planos e limites.
6. Isolamento total de dados entre assinantes.

### Não-objetivos (v1)
- App mobile (vem depois do web pronto; framework a definir). [decisão do Davi]
- IA / texto livre.
- Editor livre de fluxos (estilo n8n). A estrutura deve permitir adicioná-lo depois. [escolha do Claude]
- Dono conversando com o Ruby pelo WhatsApp.
- Múltiplos números de WhatsApp por assinante.
- Pix recorrente (Stripe BR não oferece Pix Automático de forma confiável; reavaliar).

### Anti-objetivos (falha mesmo que "funcione")
- Um assinante ver qualquer dado de outro.
- Mensagem automática enviada duas vezes ao mesmo cliente (lembrete duplicado) ou enviada fora do horário configurado.
- Agendamento em horário já ocupado na agenda do Ruby ou, com Google conectado, no Calendar.
- O dono ter que pedir ajuda ao Davi para configurar o básico.
- Interface com cara genérica de "template de IA".

## 4. Restrições

- **WhatsApp:** somente **API oficial (Cloud API)**. O Ruby atua como **Meta Tech Provider** com **Embedded Signup** e **coexistência** (dono mantém o app WhatsApp Business no celular). [decisão do Davi]
- **Custos de envio da Meta** são cobrados **diretamente do dono** (forma de pagamento na WABA dele). O Ruby não revende mensagens. [escolha do Claude, aceita]
- **Mensagens iniciadas pelo Ruby** fora da janela de 24h exigem **templates aprovados pela Meta** (categoria utilidade). Lembretes/confirmações usam templates.
- **Google:** escopos de Calendar e Sheets são sensíveis → app precisa de **verificação do Google** antes do lançamento público. Preferir `drive.file` (acesso só aos arquivos criados pelo Ruby) ao escopo amplo de Sheets. [escolha do Claude]
- **Verificações (Meta Tech Provider + Google)** são responsabilidade do Davi e **bloqueiam o lançamento público**, não o desenvolvimento. [decisão do Davi]
- Fuso horário: cada negócio tem seu fuso (default `America/Sao_Paulo`); todo horário é armazenado em UTC.
- LGPD: dados de clientes finais (nome, telefone, conversas) pertencem ao assinante; prever exclusão de conta e exportação. [escolha do Claude]

## 5. Planos e limites [decisão do Davi]

Unidade de cobrança: **atendimento** = uma conversa com **um cliente** dentro de uma **janela de 24h**, independentemente do número de mensagens. Contagem **mensal** (ciclo da assinatura).

| Plano | Preço | Atendimentos/mês | Disparo para lista |
|---|---|---|---|
| Free | R$ 0 | 30 | bloqueado [escolha do Claude] |
| Pro | R$ 90 | 300 | limite separado [a definir pelo Davi; default 500 envios/mês] |
| Empresarial | R$ 300 | 1.500 | limite separado [default 3.000 envios/mês] |

- Ao atingir o limite: o Ruby **para de responder automaticamente** novas conversas, encaminha para "falar com atendente" (mensagem fixa) e avisa o dono no painel e por e-mail. Lembretes de agendamentos já criados **continuam**. [escolha do Claude]
- Aviso ao dono em 80% e 100% do limite. [escolha do Claude]
- Limites ficam em constante compartilhada (`packages/shared/plans.ts`) para valer em front e back.

## 6. Funcionalidades

### 6.1 Onboarding (self-service)
1. Cadastro/login (Google ou e-mail/senha).
2. Dados do negócio: nome, fuso, endereço, horário de funcionamento por dia da semana.
3. Serviços: nome, duração, preço (opcional), modalidade (presencial/online).
4. Conectar **WhatsApp** (Embedded Signup da Meta, com opção de coexistência).
5. Conectar **Google** (opcional; passo separado do login; pede Calendar + `drive.file`). Escolher qual calendário usar. Entra na Fase 6; até lá o Ruby funciona só com a agenda interna.
6. Montar o **menu** (vem pré-preenchido com um padrão).
7. Ligar automações (vêm com padrões sensatos).
8. Escolher plano (Free por padrão).

Checklist de onboarding visível no painel até ser concluído.

### 6.2 Menu guiado (atendimento do cliente)
- Primeira mensagem do cliente (ou palavra "menu") → Ruby envia saudação + opções.
- Opções padrão: **1 Agendar · 2 Remarcar/Cancelar · 3 Falar com atendente**. O dono pode renomear, reordenar, desativar e adicionar opções do tipo **"resposta fixa"** (ex.: endereço, preços, horário).
- Preferir **mensagens interativas** do WhatsApp (botões/listas); aceitar também o número digitado.
- Fluxo **Agendar**: escolher serviço → escolher dia (próximos N dias com vaga) → escolher horário livre → pedir nome (se cliente novo) → confirmar → criar `appointment` (e, com Google conectado, o evento no Calendar).
- Fluxo **Remarcar/Cancelar**: lista os agendamentos futuros do telefone → cancelar ou voltar ao fluxo Agendar.
- Fluxo **Atendente**: pausa o bot para aquele cliente por X horas (configurável, default 12h) e notifica o dono. O dono responde pelo app WhatsApp Business no celular (coexistência) ou pelo painel.
- Mensagem fora do menu → reenviar menu ("Não entendi. Escolha uma opção:").
- **Agenda interna é a fonte da verdade:** a tabela `appointment` decide o que está ocupado. O Google Calendar, quando conectado, é espelho e fonte extra de ocupação, nunca pré-requisito para agendar. [escolha do Claude, decorrente da ordem decidida pelo Davi em 2026-11-30]
- **Disponibilidade** = horário de funcionamento − agendamentos do Ruby − (com Google conectado) eventos ocupados no Calendar (free/busy), respeitando duração do serviço e antecedência mínima (default 2h). [escolha do Claude]
- Conversa tem **estado** (máquina de estados por cliente) com expiração (default 30 min sem resposta → volta ao início).

### 6.3 Automações (modelos prontos) [escolha do Claude, aceita]
Cada uma: ligar/desligar, editar texto (com variáveis `{nome}`, `{servico}`, `{data}`, `{hora}`, `{link_meet}`, `{negocio}`), ajustar tempo.

**Para clientes**
1. **Confirmação de agendamento** — imediata ao agendar; para eventos criados direto no Calendar pelo dono, pedido de confirmação "1 Confirmo / 2 Remarcar" X horas antes (default 24h) (esta parte depende do Google, Fase 6).
2. **Lembrete** — X horas antes (default 2h), com link do Meet se online (`{link_meet}` só passa a ter valor na Fase 6).
3. **Pós-atendimento** — X horas depois (default 3h), agradecimento/pedido de avaliação (link configurável).
4. **Disparo para lista** — mensagem (template) para contatos de uma planilha ou de uma tag; só planos pagos; respeita limite.

**Para o dono** (notificação no painel + e-mail; push no app futuro)
5. **Resumo do dia** — todo dia em horário configurado: agenda do dia e status de confirmação.
6. **Avisos na hora** — cliente confirmou, cancelou, pediu atendente, limite do plano.

Toda automação agendada roda via **pg-boss** com chave de idempotência (`automacao + agendamento + tipo`) para nunca enviar em dobro. Se o agendamento é cancelado/remarcado, jobs pendentes são cancelados/reagendados.

### 6.4 Integração Google
Entra depois das automações (Fase 6) [decisão do Davi]. Ao conectar, os agendamentos futuros já existentes no Ruby viram eventos no Calendar (backfill).
- **Calendar:** ler free/busy; criar/atualizar/cancelar eventos; adicionar **Google Meet** (conferenceData) quando serviço é online; receber mudanças feitas pelo dono direto no Calendar (push notifications/watch, com sincronização incremental via `syncToken`; fallback polling a cada 10 min). [escolha do Claude]
- **Planilhas:** o Ruby cria uma planilha "Ruby — Agendamentos" no Drive do dono e acrescenta uma linha por agendamento/alteração (data, cliente, telefone, serviço, status). Opcional: planilha "Ruby — Contatos". Disparo para lista pode ler contatos de planilha **criada ou escolhida via Picker** (compatível com `drive.file`).
- Tokens OAuth (refresh token) guardados criptografados no banco; renovação automática; se revogado → marcar integração como desconectada e avisar o dono.

### 6.5 Painel do dono (web)
- **Início:** agenda de hoje, próximos agendamentos, consumo do plano, pendências do onboarding.
- **Conversas:** lista por cliente, histórico, status (bot/atendente), botão "retomar bot", responder manualmente (dentro da janela de 24h).
- **Agendamentos:** lista/calendário, filtros, status (pendente, confirmado, cancelado, concluído, não compareceu).
- **Clientes:** contatos (nome, telefone, tags, histórico).
- **Menu & Automações:** edição com pré-visualização estilo WhatsApp.
- **Integrações:** status WhatsApp/Google, reconectar.
- **Plano & Cobrança:** plano atual, uso, upgrade, portal do Stripe.
- **Configurações:** negócio, horários, serviços, membros (futuro).

### 6.6 Admin interno (Davi)
- Lista de assinantes, plano, uso, status das integrações, erros recentes de webhook/jobs. Acesso por papel `platform_admin`.

### 6.7 Cobrança
- **Stripe Billing** (cartão) com Checkout + Customer Portal. [decisão do Davi]
- Webhooks do Stripe atualizam `subscription` local (status, plano, período).
- Inadimplência: período de tolerância (default 7 dias) → volta para Free.
- Módulo de cobrança isolado (interface `BillingProvider`) para permitir Asaas/Pix depois. [escolha do Claude]

### 6.8 Landing page (site público) [decisão do Davi, 2026-12-07]
- O `/` é a **landing page do Ruby**, para donos de negócio acharem o Ruby na internet. Visitante **sem sessão** vê a landing; dono **com sessão** é levado direto ao painel (`/inicio`). O painel continua exigindo login.
- Entra na **Fase 2** e é **atualizada a cada fase** (regra no roadmap): só aparece como "Disponível" o que já está entregue; o resto como "Em breve". Conteúdo numa fonte única (`apps/web/lib/landing-content.ts`); preços e limites sempre de `PLANS`.
- Seções: proposta + "Criar conta grátis", como funciona, funcionalidades, para quem, planos, FAQ (API oficial e coexistência, custos da Meta pagos pelo dono, dados do dono). Sem depoimentos, logos ou números inventados.
- Página estática (sem leitura de sessão na renderização; o redirect de quem tem sessão fica no `proxy.ts`), com metadados para busca e compartilhamento, `robots.txt` bloqueando o painel e `sitemap.xml`.
- Visual com a skill Taste (`design-taste-frontend`) e a marca do painel (vermelho rubi, Chivo). GSAP completo e polimento final na Fase 10, sempre com `prefers-reduced-motion`.

## 7. Abordagens consideradas

| Abordagem | Prós | Contras | Resultado |
|---|---|---|---|
| **A. Next.js + Supabase (BaaS)** | Mais rápido para lançar | Menos controle; lógica espalhada | Descartada |
| **B. Next.js (web) + Fastify (API) + Postgres/Drizzle, monorepo** | Controle total; back-end único reaproveitado pelo mobile; stack que o Davi domina | Mais código para manter | **Escolhida pelo Davi** |
| C. n8n/no-code como núcleo | Rápido para protótipo | Não serve para multi-tenant com limites por plano | Descartada |

Outras escolhas: **WhatsApp** API oficial (vs. QR code não oficial — risco de banimento) [decisão do Davi]; **Auth** Better Auth no back-end (vs. Clerk — tokens Google e usuários fora do nosso banco) [decisão do Davi]; **Fila** pg-boss (vs. BullMQ — exige Redis) [decisão do Davi]; **Automação** modelos prontos (vs. editor livre) [decisão do Davi]; **Cobrança** atendimentos/mês (vs. mensagens enviadas+recebidas) [decisão do Davi].

## 8. Arquitetura técnica

### 8.1 Stack [decisão do Davi]
- **Monorepo:** npm workspaces + Turborepo
- **Web:** Next.js (App Router), React, TypeScript, Tailwind, shadcn/ui; GSAP para animações (com `prefers-reduced-motion`)
- **API:** Node.js + Fastify (TypeScript)
- **Banco:** PostgreSQL; ORM **Drizzle**; validação **Zod**; hospedagem **Neon** [escolha do Claude — MongoDB descartado por não ser Postgres]
- **Fila/agendamentos:** pg-boss (no mesmo Postgres)
- **Auth:** Better Auth (Google + e-mail/senha), adapter Drizzle, rodando no Fastify
- **Cobrança:** Stripe Billing
- **Local:** Docker Compose (Postgres)
- **Qualidade:** Biome (lint + format), TypeScript strict
- **Testes:** Vitest (unidade/integração na API com Postgres de teste), Playwright (E2E web) [escolha do Claude]
- **Mobile:** depois; framework a definir [decisão do Davi]
- **Gerenciador de pacotes:** **npm** (workspaces). Comandos por pacote: `npm run <script> -w @ruby/<pacote>`; em todos: `npm run <script> --workspaces --if-present`. [decisão do Davi]

#### Versões fixadas (iguais ao Mariana-Core, para portar código sem ajuste)
| Pacote | Versão | Onde |
|---|---|---|
| `drizzle-orm` / `drizzle-kit` | **1.0.0-rc.5** (mesma versão em **todos** os workspaces) | `@ruby/db`, `@ruby/api` |
| `zod` | 4.x | todos |
| `fastify` | 5.x | `@ruby/api` |
| `better-auth` | 1.7.x (mesma versão em api e web) | `@ruby/api`, `@ruby/web` |
| `next` / `react` | 16.x / 19.x | `@ruby/web` |

Regra: nunca duas versões do Drizzle no monorepo. Conferir com `npm ls drizzle-orm drizzle-kit --workspaces --depth=0`.

#### Regras do Drizzle 1.0
- Relações **somente** com `defineRelations()` em `packages/db/src/schema/relations.ts`. A função antiga `relations()` **não existe** na 1.0.
- Cliente: `drizzle({ client, relations })` (não `drizzle(client, { schema })`).
- Migrações no formato 1.0 (uma pasta por migração com `snapshot.json`). Migrações antigas são convertidas com `npx drizzle-kit up`.
- O `@better-auth/cli generate` ainda gera `relations()` antigos no `auth.ts`: após gerar, **apagar esses blocos** e manter as relações só no `relations.ts`. O adapter recebe as tabelas explicitamente: `drizzleAdapter(db, { provider: "pg", schema })`.

### 8.2 Estrutura do repositório
```
ruby/
├─ apps/
│  ├─ web/          Next.js — painel do dono + admin + landing (App Router em apps/web/app, sem src/)
│  ├─ api/          Fastify — REST, webhooks, Better Auth, workers pg-boss
│  └─ mobile/       (futuro)
├─ packages/
│  ├─ db/           schema Drizzle (+ schema/relations.ts), migrações, client
│  ├─ shared/       schemas Zod, tipos, constantes de planos, utils de data
│  └─ config/       tsconfig base
├─ docker-compose.yml
├─ biome.json
├─ turbo.json
└─ package.json      (workspaces: apps/*, packages/*)
```

### 8.3 Processos
- **api (HTTP):** rotas REST `/v1/...`, `/auth/*` (Better Auth), `/webhooks/whatsapp`, `/webhooks/stripe`, `/webhooks/google-calendar`.
- **worker:** mesmo pacote `apps/api`, entrypoint separado, roda handlers do pg-boss (envio de mensagens, lembretes, sync Calendar, resumo diário, append em planilha).
- **web:** Next.js consome a API via cliente tipado (tipos/Zod do `packages/shared`). Sessão via cookie do Better Auth (domínio compartilhado, ex.: `app.ruby...` e `api.ruby...`). [escolha do Claude]

### 8.4 Fluxo de mensagem recebida
1. Meta → `POST /webhooks/whatsapp` → validar assinatura (`X-Hub-Signature-256`) → responder 200 rápido → enfileirar job `inbound.process` (dedupe por `message.id`).
2. Worker: resolver tenant pelo `phone_number_id` → upsert contato → registrar mensagem → contar atendimento (abre nova janela de 24h se não houver) → checar limite do plano → rodar máquina de estados do menu → enfileirar `outbound.send`.
3. `outbound.send`: chama Cloud API, registra status; atualiza com webhooks de status (sent/delivered/read/failed).
4. Mensagens "echo" da coexistência (enviadas pelo dono no celular) → registradas no histórico e pausam o bot para aquele cliente. [escolha do Claude]

### 8.5 Modelo de dados (inicial)
Toda tabela de negócio tem `tenant_id` e toda consulta passa por um helper que exige `tenant_id` (camada de repositório). [escolha do Claude]

- `user`, `session`, `account`, `verification` — Better Auth
- `tenant` — negócio (nome, fuso, slug)
- `membership` — user ↔ tenant, papel (`owner`; `staff` futuro)
- `business_hours` — tenant, dia da semana, abre, fecha
- `service` — nome, duração_min, preço, modalidade
- `whatsapp_connection` — waba_id, phone_number_id, número, token (criptografado), status, coexistência
- `google_connection` — google_account_email, refresh_token (criptografado), calendar_id, spreadsheet_id, watch_channel, sync_token, status
- `contact` — telefone (E.164), nome, tags, opt_out
- `conversation` — contact, estado da máquina, contexto (jsonb), bot_paused_until, last_inbound_at
- `message` — conversation, direção, tipo, conteúdo, wa_message_id (único), status
- `attendance` — contact, janela_inicio, janela_fim, ciclo (para contagem do plano)
- `appointment` — contact, service, início, fim, status, google_event_id, meet_link, origem (ruby/calendar)
- `menu` / `menu_option` — ordem, rótulo, tipo (agendar/remarcar/atendente/resposta_fixa), payload
- `automation` — tipo, ativo, offset_minutos, template_name, texto, variáveis
- `wa_template` — nome, idioma, categoria, status de aprovação na Meta
- `broadcast` — template, público (planilha/tag), status, contagens
- `subscription` — plano, status, stripe_customer_id, stripe_subscription_id, período
- `usage_counter` — tenant, ciclo, atendimentos, disparos
- `notification` — para o dono (tipo, lida)
- `audit_log` — ações relevantes

### 8.6 Segurança
- Tokens (Meta, Google) criptografados em repouso (AES-256-GCM, chave em env).
- Validação de assinatura em todos os webhooks.
- Zod em toda entrada; rate limit nas rotas públicas.
- Testes automatizados de isolamento entre tenants.
- Segredos só via variáveis de ambiente; `.env.example` versionado.

### 8.7 Reaproveitamento do Mariana-Core [decisão do Davi]
O Mariana-Core (`github.com/DaviC18/Mariana-Core`, `apps/api`) usa o mesmo stack. **Não é base do Ruby** (é single-tenant, com acesso por chave de admin, e o núcleo é IA e consórcio). Ele é **fonte de peças**: ao portar, todo acesso a dados ganha `tenant_id` e passa pelos repositórios com `tenantId`.

**Portar quase igual**
| Mariana (`apps/api/src/...`) | Uso no Ruby | Fase |
|---|---|---|
| `utils/verify-webhook-signature.ts` | Assinatura dos webhooks da Meta | 2 |
| `integrations/whatsapp/{whatsapp-client,whatsapp-errors,whatsapp-types,whatsapp-service}.ts` | Envio pela Cloud API, timeout e classificação de erro | 2 |
| `services/conversations/whatsapp-compliance.ts` | Janela de 24h e opt-out | 2 |
| `lib/logger.ts`, `lib/error-classification.ts`, `utils/retry-backoff.ts` | Logs com segredos mascarados, retry | 2 |
| `lib/security/{constant-time,signed-token}.ts` | Comparação segura, state OAuth assinado | 2, 6 |
| `integrations/google-calendar/{google-calendar-errors,calendar-connection-health}.ts` | Token revogado (`invalid_grant`), reconexão | 6 |
| `tests/support/` (guarda de banco de teste, bloqueio de rede) | Testes seguros | 2 |

**Portar a lógica, reescrevendo com `tenant_id`**
| Mariana | Ruby | Fase |
|---|---|---|
| `routes/whatsapp/webhook-whatsapp.ts` + tabela `whatsapp_webhook_events` (dedup) | Webhook com deduplicação | 2 |
| `services/messaging/outbound-messages.ts` (outbox com lease e chave de idempotência) | `outbound.send` no pg-boss com chave de idempotência | 2 |
| `services/conversations/{active-conversation,session-rotation,inbound-message-batch,stale-tap-reply}.ts` | Conversa ativa única, agrupamento de mensagens, toque em botão antigo | 3 |
| `routes/google-calendar/auth-google.ts` (state assinado + cookie de nonce) | Conexão Google separada do login | 6 |
| `integrations/google-calendar/google-calendar-service.ts` (evento + Meet, `getMeetLink`) | Criação de eventos e Meet | 6 |
| `services/calendar/{availability,scheduling-availability,scheduling-offer-service,scheduling-choice-service,scheduling-confirmation-service,scheduling-cancellation-service,scheduling-session-expiration}.ts` | Disponibilidade, oferta com botões, confirmar e cancelar (sem chamadas ao Google; free/busy entra na Fase 6) | 4 |
| `services/calendar/appointment-service.ts` (Calendar + banco + compensação) | Criação do agendamento: parte do banco na Fase 4; parte Calendar e compensação na Fase 6 | 4, 6 |
| `apps/web/src/components/{layout,ui,conversations,appointments}` | Ponto de partida de telas (depois o Impeccable) | 2, 4, 9 |

**Não portar na v1:** `ai/*`, base de conhecimento de consórcio e Ademicon, qualificação de leads, ingestão por Meta/Google Ads, `generateMarianaResponse`. Referência para a fase de IA: `services/flow-v2/` (roteador com listas fechadas de intenção antes de chamar o modelo).

**Fila:** o Ruby usa **pg-boss**. Da fila própria do Mariana (`autonomous_tasks`) vêm só os padrões: uma tarefa por conversa por vez e chave de idempotência em todo envio.

## 9. Diretrizes para agentes (Claude Code)

### 9.1 Processo — Superpowers
- `writing-plans` → plano; **`subagent-driven-development` → execução** (padrão do projeto, com as adaptações de 9.4). `executing-plans` só se o Davi pedir execução sem subagentes.
- `test-driven-development` obrigatório no back-end crítico: webhooks, máquina de estados, disponibilidade, contagem de atendimentos, automações/pg-boss, cobrança
- `systematic-debugging` em qualquer bug; `requesting-code-review` ao fim de cada fase; `verification-before-completion` antes de dizer "pronto"
- Sem worktree: trabalho direto na branch atual [decisão do Davi]. `using-git-worktrees` e `finishing-a-development-branch` não são usados.

### 9.2 Skills de tecnologia
| Área | Skill | Instalação |
|---|---|---|
| Descoberta | find-skills | `npx skills add vercel-labs/skills --skill find-skills` |
| Design do painel | impeccable | `npx skills add pbakaus/impeccable` |
| Landing page | taste-skill (instalada como `design-taste-frontend`) | `npx skills add Leonxlnx/taste-skill` |
| Animação | gsap-skills (gsap-react) | `npx skills add https://github.com/greensock/gsap-skills` |
| React/Next | vercel-react-best-practices, vercel-composition-patterns, web-design-guidelines | `npx skills add vercel-labs/agent-skills` |
| Next.js | next-best-practices | `npx skills add vercel-labs/vercel-skills --skill next-best-practices` |
| UI | shadcn | `npx skills add shadcn/ui` |
| Auth | better-auth | `npx skills add better-auth/skills` |
| Pagamento | stripe-best-practices | `npx skills add stripe/ai --skill stripe-best-practices` |
| Testes E2E | webapp-testing | `npx skills add anthropics/skills --skill webapp-testing` |

Regras: **Impeccable no painel; Taste só na landing** (evitar regras conflitantes). Fastify, Drizzle e pg-boss: seguir documentação oficial (não há skill confiável). Acessibilidade: rodar `web-design-guidelines` e `/audit` do Impeccable antes de concluir cada tela.

### 9.3 Convenções
- Idioma da interface: **português (pt-BR)**; código e nomes técnicos em inglês.
- Biome sem erros; `tsc --noEmit` sem erros; testes passando antes de cada commit.
- Commits pequenos e convencionais (`feat:`, `fix:`, `chore:`...).

### 9.4 Execução com subagentes [decisão do Davi, 2026-12-07]
A sessão principal do Claude Code é o **controlador**: lê o plano, despacha subagentes e cuida do ledger. Ela não implementa tasks. A skill `subagent-driven-development` vale com estas adaptações, que têm prioridade sobre o texto da skill:

1. **Por task:** um subagente implementador novo (Agent tool), depois um subagente revisor da task (conformidade com o plano/spec + qualidade). Achado Crítico ou Importante volta para o mesmo implementador (fix loop da skill) e passa por nova revisão.
2. **Nenhum subagente commita.** Nem `git add`, `git commit`, `git stash`, `git checkout`, `git reset` ou troca de branch, nem `git add -N`. O implementador entrega as mudanças no working tree. Essa regra vai escrita em todo prompt de despacho.
3. **Portão por task (substitui a "execução contínua" da skill):** revisão limpa → o controlador roda a verificação da task, marca a task no plano, entrega resumo + mensagem de commit sugerida e **para**. A próxima task só começa depois que o Davi confirmar o commit.
4. **Pacote de revisão sem commits:** antes de despachar o implementador, o working tree precisa estar limpo (fora `.superpowers/`, que é ignorado). Se não estiver, o controlador para e pede o commit ao Davi. BASE = `HEAD`. O pacote é um arquivo em `.superpowers/sdd/<plano>/review-task-<N>.diff` com `git status --porcelain`, `git diff --stat HEAD`, `git diff -U10 HEAD` e, para cada arquivo novo (`git ls-files --others --exclude-standard`), `git diff --no-index -U10 /dev/null <arquivo>`. O script `review-package` da skill não serve aqui, porque exige um intervalo de commits.
5. **Um implementador por vez.** Nunca dois em paralelo: dividem o working tree e o banco `ruby_test`. Revisores e investigadores somente leitura podem rodar em paralelo.
6. **Subagentes seguem o `CLAUDE.md`:** sem dev server em segundo plano (servidor de teste é derrubado pelo PID que o subiu), testes sem rede, só o banco `ruby_test`.
7. **Modelo sempre explícito no despacho:** `haiku` para task com o código completo no plano em 1–2 arquivos; `sonnet` para task de integração e para revisores de task; `opus` para task de segurança ou concorrência (webhook, idempotência, criptografia, cobrança) e para a revisão final da fase.
8. **Skills no despacho:** o controlador diz ao subagente quais skills usar (TDD no back-end crítico, `impeccable` no painel, `design-taste-frontend` na landing, `supabase-postgres-best-practices` no schema, etc.), conforme 9.2 e o plano.
9. **Ledger:** `.superpowers/sdd/<plano>/progress.md` (já no `.gitignore`), criado pelo script `sdd-workspace` da skill. Depois de compactação de contexto, valem o ledger, o plano e o `git log`, nunca a memória da conversa.
10. **Decisões:** ambiguidade técnica que o plano e a spec não resolvem, o controlador decide e registra no ledger (`Ruling: ...`). O que muda escopo, produto ou custo vai para o Davi no portão da task.
11. **Fim de fase:** revisão da fase inteira (`requesting-code-review`) por um subagente `opus`, com o diff desde o commit de início da fase até o working tree. Achados Críticos e Importantes são corrigidos por um implementador e revisados de novo. Depois, verificação completa (CI do README) e entrega sem commit.
12. **Papéis em `.claude/agents/`** [decisão do Davi, 2026-12-07]: implementador = `ruby-implementer` (ou `ruby-db` em task de schema); revisor da task = `ruby-reviewer`, mais `ruby-security-reviewer` nas tasks de segurança ou concorrência; plano = `ruby-planner`; decisões técnicas = `ruby-architect`; testes e verificação = `ruby-tester`; bugs = `ruby-debugger`. O `model` do despacho prevalece sobre o padrão do agente. Um hook (`.claude/hooks/block-git-writes.mjs`) bloqueia git de escrita em todos eles.

## 10. Fases de entrega [escolha do Claude]
A ordem e o escopo de cada fase estão em `docs/plans/2026-11-16-ruby-roadmap.md`. Resumo: (1) fundação + auth + tenants + horários/serviços → (2) WhatsApp + landing pública → (3) menu guiado → (4) agendamento ponta a ponta com agenda interna → (5) automações → (6) Google (Calendar, Meet, Planilhas) → (7) planos e Stripe → (8) disparos → (9) painel completo e admin → (10) polimento final da landing, do painel e lançamento. A landing é atualizada ao fim de cada fase (6.8) → depois: mobile e IA.

## 11. Dependências externas (bloqueiam lançamento, não desenvolvimento)
- Conta Meta Business verificada + cadastro como **Tech Provider** + app Meta com WhatsApp e Embedded Signup — **Davi**.
- **Verificação do app no Google** (escopos sensíveis) + tela de consentimento — **Davi**.
- Conta **Stripe** Brasil — **Davi**.
- Durante o desenvolvimento: usar número de teste da Meta e usuários de teste do Google.

## 12. Deixado para o builder
- Bibliotecas auxiliares (ex.: cliente HTTP, date-fns vs. dayjs, componentes de calendário).
- Detalhes visuais (o Impeccable guia).
- Estrutura interna de pastas dentro de cada app.
- Estratégia de deploy (sugestão: web na Vercel; API + worker em serviço de container, ex.: Railway/Fly/Render). [escolha do Claude — o Davi pode trocar]

## 13. Questões em aberto

**Decidido:**
- ~~**Agenda por negócio ou por profissional?**~~ **Por negócio (opção A)** [decisão do Davi, 2026-12-04]. Texto original: Opção A: uma agenda por negócio (e um Google Calendar por negócio na Fase 6). Opção B: cada profissional (barbeiro, dentista) com a própria agenda (e o próprio Calendar na Fase 6), e o cliente escolhe o profissional ou recebe o primeiro livre, como os consultores do Mariana. A opção B acrescenta a tabela `professional`, a relação serviço × profissional, `appointment.professional_id`, `google_connection` por profissional e um passo "escolher profissional" no menu.

**Não bloqueiam a v1:**
- Limites exatos de disparo para lista por plano.
- Framework do mobile.
- Gateway com Pix recorrente (Asaas) — depois.
- Nome de domínio e identidade visual do Ruby.
