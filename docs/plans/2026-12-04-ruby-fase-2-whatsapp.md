# Ruby — Fase 2: WhatsApp — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task, **com as adaptações da spec, seção 9.4** (nenhum subagente commita; parar após cada task até o Davi commitar; pacote de revisão a partir do working tree; sem worktree). `superpowers:executing-plans` só se o Davi pedir execução sem subagentes. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O dono conecta o número dele pelo Embedded Signup da Meta (com coexistência), o Ruby recebe as mensagens dos clientes por webhook assinado, guarda contatos, conversas e histórico, mostra tudo no painel e deixa o dono responder manualmente dentro da janela de 24h. Além disso, o `/` passa a ser a landing page pública do Ruby (visitante sem sessão a vê; dono com sessão vai direto para `/inicio`), com o conteúdo refletindo só o que já está entregue.

**Architecture:** `POST /webhooks/whatsapp` valida a assinatura sobre o corpo cru, responde 200 e enfileira um job pg-boss por mensagem (`inbound.process`) e por status (`status.process`). O worker (`apps/api/src/worker.ts`, mesmo pacote, entrypoint separado) resolve o tenant pelo `phone_number_id`, grava contato, conversa e mensagem com dedupe por `wa_message_id`. A resposta manual cria a mensagem `pending` e enfileira `outbound.send`, que chama a Cloud API com o token do tenant (AES-256-GCM em repouso). Sem menu nem resposta automática nesta fase (Fase 3).

**Tech Stack:** o da Fase 1 + `pg-boss` 12 (novo no projeto: o Mariana não usa pg-boss, então não há código para portar; seguir a documentação do pg-boss 12), Graph API da Meta via `fetch`, Facebook JS SDK no web (só para o Embedded Signup).

**Spec:** `docs/specs/2026-11-16-ruby-design.md` (4 Restrições, 6.5 Conversas/Integrações, 8.3 Processos, 8.4 Fluxo de mensagem recebida, 8.5 Modelo de dados, 8.6 Segurança, 8.7 Reaproveitamento do Mariana-Core). Plano anterior: `docs/plans/2026-11-16-ruby-fase-1-fundacao-auth.md`.

**Fonte de peças:** Mariana-Core local em `~/Documentos/Programing/Projects/mariana-core/apps/api/src` (abaixo, `MARIANA/`). Ao portar: sem `env` global (tudo por parâmetro), todo acesso a dados com `tenantId`.

## Global Constraints

- **Commits são feitos pelo Davi.** Nenhum agente roda `git add`, `git commit`, `git push` ou altera branches. Cada task termina com as mudanças no working tree; o agente para até o Davi confirmar o commit.
- Trabalhar direto na branch atual, sem worktree.
- **Execução com subagentes** (spec 9.4): a sessão principal só coordena; cada task tem um implementador e um revisor (modelo explícito no despacho). Modelos sugeridos: `sonnet` nas Tasks 3, 5, 6, 8, 9, 11, 12 e 13; `opus` nas Tasks 4 (token e Graph API), 7 (assinatura do webhook) e 10 (envio idempotente) e na revisão final da fase. Um implementador por vez.
- **npm**; Drizzle **1.0.0-rc.5** exato em todos os workspaces; relações só em `packages/db/src/schema/relations.ts` com `defineRelations()`.
- Agenda **por negócio** (decisão do Davi, 2026-12-04): nenhuma tabela `professional` nesta fase nem nas seguintes.
- WhatsApp **somente Cloud API oficial**, Ruby como Tech Provider com Embedded Signup e coexistência.
- Toda tabela nova tem `tenant_id uuid not null references tenant(id) on delete cascade`; toda query de negócio recebe `tenantId`. A única busca sem `tenantId` é a resolução do tenant por `phone_number_id` no worker.
- Tokens da Meta criptografados em repouso com **AES-256-GCM**, chave em env. Nunca logar token, `code`, `hub.verify_token` nem a assinatura.
- Assinatura `X-Hub-Signature-256` validada em todo `POST /webhooks/whatsapp`, sobre os **bytes crus** do corpo.
- Mensagem livre só dentro da **janela de 24h** desde a última mensagem do cliente; fora dela, 409. Templates ficam para a Fase 5.
- Nenhum envio em dobro: chave de idempotência no POST de resposta; `outbound.send` só envia mensagem que ele mesmo reivindicou (`pending → sending`); resultado incerto vira `unknown` e **nunca** é reenviado sozinho.
- Testes nunca saem para a rede: guarda de egress no setup do Vitest; Graph API sempre mockada (`fetch` espionado) ou servida pelo fake local no E2E.
- Interface em pt-BR; código em inglês. Biome e `tsc --noEmit` limpos; Zod em toda entrada (schemas em `packages/shared`).
- Landing: Taste (`design-taste-frontend`) **só na landing**, Impeccable **só no painel** (spec 9.2). A landing só anuncia como disponível o que já está entregue (spec 6.8); nada de depoimentos, logos, números ou clientes inventados (`apps/web/PRODUCT.md`, Evidence on Hand).
- Skills: `vercel-react-best-practices`, `shadcn` e `impeccable` no web; `web-design-guidelines` antes de concluir cada tela; `supabase-postgres-best-practices` antes de mexer no schema.

## Review Focus

1. **Meta reenviando o mesmo webhook** (retry dela, ou dois POSTs com a mesma mensagem) → a mensagem aparece uma vez só no histórico. Teste: Task 8 (`processInbound` duas vezes com o mesmo `wamid`).
2. **Corpo do webhook com acentos/emoji ou reformatado** → a assinatura é conferida nos bytes recebidos; um corpo alterado (mesmo JSON equivalente) dá 401 e nada é enfileirado. Teste: Task 7.
3. **Dono clica "Enviar" duas vezes ou a rede repete o POST** → um único envio ao cliente. Teste: Task 9 (mesma `idempotencyKey` → mesma mensagem, um job).
4. **Envio que estoura o timeout ou cai a conexão depois de sair** → mensagem fica `unknown` ("Envio não confirmado" no painel) e não é reenviada pelo retry do pg-boss. Teste: Task 10.
5. **Webhook de um `phone_number_id` desconectado ou de outro negócio, e conversa de outro tenant na URL** → mensagem descartada (nunca anexada a outro tenant); rota do painel responde 404. Testes: Task 8 e Task 9.
6. **Ambiente sem `META_APP_SECRET` ou sem `WHATSAPP_WEBHOOK_VERIFY_TOKEN`** → webhook responde 503 e não enfileira nada (HMAC com chave vazia é forjável). Teste: Task 7.
7. **Número desconectado de um negócio e conectado em outro** → a nova conexão funciona (unicidade só entre conexões `connected`). Teste: Task 6 (e schema na Task 3).
8. **Worker cai entre reivindicar e enviar** → a mensagem não fica "Enviando" para sempre: o reaper passa para `unknown`. Teste: Task 10.
9. **Status da Meta chega antes do `wa_message_id` ser gravado** → o job de status é repetido até achar a mensagem; o status não se perde. Teste: Task 8.
10. **Visitante sem sessão abre `/`** → vê a landing, não o login; **dono com sessão abre `/`** → vai para `/inicio`; o painel sem sessão continua mandando para `/entrar?next=`. Teste: Task 2.
11. **Landing anunciando o que não existe** → toda funcionalidade vem de `landing-content.ts` com `status`; o que não está entregue aparece como "Em breve". Teste: Task 2 (E2E) e revisão na Task 13.

---

## File Structure

```
apps/api/src/
├─ env.ts                         + META_*, WHATSAPP_*, TOKEN_ENCRYPTION_KEY
├─ lib/
│  ├─ crypto.ts                   encryptSecret / decryptSecret (AES-256-GCM)
│  ├─ constant-time.ts            safeEqual (porta MARIANA/lib/security/constant-time.ts)
│  └─ redact.ts                   redactSensitiveQuery (porta de MARIANA/lib/logger.ts)
├─ test/
│  ├─ helpers.ts                  + recordingQueue(), testApp({ queue })
│  └─ network-guard.ts            guarda de egress (porta MARIANA/tests/support/test-network-egress-guard.ts)
├─ queue/
│  ├─ jobs.ts                     JobName, JobData, Queue (interface), isLastAttempt
│  └─ boss.ts                     createBossQueue(url, { maintenance }): Queue + start/stop sobre pg-boss
├─ integrations/whatsapp/
│  ├─ errors.ts                   WhatsAppSendError, classifyWhatsAppHttpError (porta)
│  ├─ client.ts                   WhatsAppClient por tenant (porta, sem env global)
│  ├─ graph.ts                    exchangeCode, subscribeApp, registerPhone, getPhoneNumber
│  └─ signature.ts                verifyWebhookSignature (porta MARIANA/utils/verify-webhook-signature.ts)
├─ modules/whatsapp/
│  ├─ connection-repo.ts          conexão do tenant (token criptografado)
│  ├─ connection-routes.ts        GET/POST/DELETE /v1/whatsapp/connection (+ /manual)
│  ├─ webhook-routes.ts           GET/POST /webhooks/whatsapp
│  ├─ webhook-payload.ts          Zod do payload da Meta (subconjunto usado)
│  ├─ compliance.ts               evaluateOutbound, isOptOutRequest (porta)
│  ├─ inbound.ts                  processInbound, processStatus (handlers)
│  └─ outbound.ts                 processOutbound (handler), reapStuckSends (job outbound.reap)
├─ modules/conversations/
│  ├─ repo.ts                     contatos, conversas, mensagens (sempre com tenantId)
│  └─ routes.ts                   GET /v1/conversations, GET/POST /v1/conversations/:id/messages
├─ worker.ts                      registra handlers no pg-boss
└─ standalone.ts                  HTTP + worker no mesmo processo (dev e E2E)
packages/db/src/schema/whatsapp.ts   whatsapp_connection, contact, conversation, message
packages/shared/src/whatsapp.ts      DTOs e inputs Zod
apps/web/
├─ app/page.tsx                  landing pública (substitui o redirect para /inicio)
├─ app/{robots,sitemap}.ts
├─ components/landing/*.tsx
├─ lib/landing-content.ts        funcionalidades (com status), passos e FAQ da landing
├─ proxy.ts                      `/` com sessão → /inicio
├─ app/(painel)/integracoes/page.tsx
├─ app/(painel)/conversas/page.tsx
├─ app/(painel)/conversas/[id]/page.tsx
├─ app/(painel)/conversas/actions.ts, app/(painel)/integracoes/actions.ts
├─ components/whatsapp/{connect-button,connection-card}.tsx
├─ components/conversations/{conversation-list,message-thread,reply-box,auto-refresh}.tsx
└─ e2e/{fake-graph.mjs,whatsapp.spec.ts,landing.spec.ts}
```

---

### Task 1: Base de segurança, env e guarda de rede nos testes ✅ (verificada em 2026-12-07)

**Files:**
- Create: `apps/api/src/lib/{crypto,constant-time,redact}.ts` e testes `*.test.ts` ao lado; `apps/api/src/test/network-guard.ts`
- Modify: `apps/api/src/env.ts`, `apps/api/src/app.test.ts`, `apps/api/vitest.config.ts` (`setupFiles: ["src/test/network-guard.ts"]`), `apps/api/src/app.ts` (logger), `apps/api/src/test/helpers.ts` (`testEnv` com os envs novos), `.env.example`, `apps/web/playwright.config.ts` (env da API)

**Interfaces:**
- Produces:
  - `encryptSecret(plain: string, keyB64: string): string` → `"v1.<iv b64url>.<tag b64url>.<ciphertext b64url>"`; `decryptSecret(blob: string, keyB64: string): string` (lança em blob adulterado ou chave errada).
  - `safeEqual(given: string, expected: string): boolean`.
  - `redactSensitiveQuery(text: string): string` (mascara `*token`, `*secret`, `*key`, `*signature`, `*password`, `code`, `state`, `hub.verify_token`).
  - Env novos: `META_APP_ID` (string, default `""`), `META_APP_SECRET` (default `""`), `META_GRAPH_API_VERSION` (default `"v24.0"`), `META_GRAPH_BASE_URL` (url, default `"https://graph.facebook.com"`), `WHATSAPP_WEBHOOK_VERIFY_TOKEN` (default `""`), `WHATSAPP_SEND_TIMEOUT_MS` (coerce int, default `10000`), `WHATSAPP_MANUAL_CONNECT` (`z.stringbool()`, default `false`), `TOKEN_ENCRYPTION_KEY` (base64 que decodifica em 32 bytes; obrigatório sempre). Em `NODE_ENV=production`: `META_APP_ID`, `META_APP_SECRET` e `WHATSAPP_WEBHOOK_VERIFY_TOKEN` obrigatórios e `WHATSAPP_MANUAL_CONNECT` proibido (mesmo padrão do `superRefine` do Google). Fora de produção os defaults vazios só servem para subir a API sem Meta; com `META_APP_SECRET` ou `WHATSAPP_WEBHOOK_VERIFY_TOKEN` vazio o webhook fica desligado (Task 7), nunca valida com chave vazia.

- [x] **Step 1: Testes que falham**
  - `crypto.test.ts`: `"round-trips a secret"`; `"uses a fresh IV each time"` (dois `encryptSecret` do mesmo texto diferem); `"rejects a tampered ciphertext"` (trocar 1 char do último segmento → `decryptSecret` lança); `"rejects the wrong key"`.
  - `constant-time.test.ts`: iguais → `true`; tamanhos diferentes → `false` sem lançar.
  - `redact.test.ts`: `"/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=abc&hub.challenge=1"` → contém `hub.verify_token=%5BRedacted%5D` e mantém `hub.challenge=1`.
  - `app.test.ts` (`loadEnv`): `TOKEN_ENCRYPTION_KEY` ausente ou com 16 bytes → lança `/TOKEN_ENCRYPTION_KEY/`; produção sem `META_APP_SECRET` → lança; produção com `WHATSAPP_MANUAL_CONNECT=true` → lança.
  - `network-guard`: teste `"blocks non-loopback egress in tests"` — `fetch("https://graph.facebook.com/")` rejeita com `TestNetworkEgressError`.
- [x] **Step 2:** `npm test -w @ruby/api` → os novos falham.
- [x] **Step 3:** Implementar. Porta direta de `MARIANA/lib/security/constant-time.ts`, de `redactSensitiveQuery` em `MARIANA/lib/logger.ts` e de `MARIANA/tests/support/test-network-egress-guard.ts` (mantendo loopback e a válvula `ALLOW_TEST_NETWORK=1`). `crypto.ts` com `node:crypto` (`aes-256-gcm`, IV de 12 bytes). No `app.ts`, logger com `serializers.req` que passa `url` por `redactSensitiveQuery`. Atualizar `.env.example` (com comentário pt-BR de como gerar a chave: `openssl rand -base64 32`), `testEnv` e o env do Playwright com uma chave fixa de teste.
- [x] **Step 4:** `npm test -w @ruby/api` → PASS; Biome e typecheck limpos.
- [x] **Step 5: Entregar sem commit** — mensagem sugerida `feat(api): token encryption, env for meta and test egress guard`.

---

### Task 2: Landing page pública e entrada pelo `/` ✅ (verificada em 2026-12-07)

**Files:**
- Create: `apps/web/lib/landing-content.ts`, `apps/web/components/landing/*.tsx` (seções), `apps/web/app/robots.ts`, `apps/web/app/sitemap.ts`, `apps/web/e2e/landing.spec.ts`
- Modify: `apps/web/app/page.tsx` (hoje `redirect("/inicio")`; vira a landing), `apps/web/proxy.ts` (matcher passa a incluir `/`), `apps/web/app/layout.tsx` (`metadataBase`, Open Graph), `.env.example` e `apps/web/playwright.config.ts` (`NEXT_PUBLIC_SITE_URL`)

**Interfaces:**
- Produces:
  - Roteamento do `/` em `proxy.ts`: com cookie de sessão (`getSessionCookie`) → redirect para `/inicio`; sem cookie → `NextResponse.next()` (a landing, **não** o login). Demais rotas como hoje. Cookie vencido ou forjado em `/` vai para `/inicio`, e o `requireCurrentTenant()` devolve para `/entrar`, como já acontece.
  - A página do `/` não lê `cookies()`/`headers()`: fica estática (pré-renderizada, boa para SEO e tempo de carga). Quem decide o redirect é o proxy.
  - `landing-content.ts` (fonte única do conteúdo que muda com o projeto):
    - `LANDING_FEATURES: { id: string; title: string; description: string; status: "available" | "soon"; phase: number }[]`. Nesta task `available` só o que a Fase 1 entregou (cadastro self-service, horários de funcionamento, serviços); WhatsApp, conversas, menu guiado, agendamento, automações, Google e cobrança como `soon`. A Task 13 promove o que a Fase 2 entregar.
    - `LANDING_SEGMENTS: { id: string; label: string; greeting: string; services: string[] }[]` (barbearia, clínica, cafeteria, lanchonete, estética…): saudação e serviços de exemplo que a prévia da conversa usa quando o visitante escolhe o segmento.
    - `LANDING_STEPS` (como funciona, 3 passos) e `LANDING_FAQ: { question: string; answer: string }[]` (API oficial da Meta e coexistência com o app WhatsApp Business; custos de envio da Meta cobrados direto do dono; dados do dono e isolamento entre negócios; Google é opcional).
    - Preços e limites dos planos vêm de `PLANS` (`@ruby/shared`), nunca digitados na landing. Enquanto a cobrança não existir (Fase 7), Pro e Empresarial aparecem com "Em breve" e só o Free tem CTA.
  - Seções: hero (proposta + "Criar conta grátis" → `/cadastro` e "Entrar" → `/entrar`), como funciona (diagrama animado WhatsApp → Ruby → agenda e painel), funcionalidades (selo "Disponível"/"Em breve"), painel (`app-frame`), para quem (botões de segmento que trocam saudação e serviços da conversa; troca só por clique, nunca automática), planos, FAQ, rodapé. Copy em pt-BR, voz profissional e sóbria (PRODUCT.md). Marca do DESIGN.md (vermelho rubi, Chivo/Chivo Mono). Sem depoimentos, logos, métricas ou capturas falsas.
  - SEO: `metadata` com título "Ruby — atendimento e agendamento pelo WhatsApp", descrição, `openGraph` e `metadataBase` de `NEXT_PUBLIC_SITE_URL` (default `http://localhost:3000`). `robots.ts`: permite `/`, `/entrar`, `/cadastro`; bloqueia `/inicio`, `/configuracoes`, `/onboarding`, `/conversas`, `/integracoes`. `sitemap.ts`: `/`.
  - Animação: mínima nesta fase e sempre com `prefers-reduced-motion`; o GSAP completo fica para o polimento da Fase 10.
  - **Decisões do Davi (2026-12-07):**
    - Taste como **método e gate** (tipo `software`, plano por telas, copy, momentos, checklist, `gate.mjs` sobre o build de produção numa porta própria); o código é Tailwind com os tokens do `DESIGN.md`. **Não** copiar o kit CSS da Taste (`system.css`/`system.js`) para `public/`. Fragmentos da Taste (`assets/ui/chat`, `calendar`, `checklist`) só como referência, reescritos em Tailwind. Os sorteios (`deal`) valem para hero, navegação e momentos; cores e fontes vêm do `DESIGN.md`. `copy-lint.mjs` não conhece pt-BR: a copy é revisada lendo, com `copy-voice.md`.
    - **Prévia com selo:** o hero mostra a conversa completa (menu e agendamento) como prévia do produto; as funcionalidades ainda não entregues levam "Em breve" na seção de funcionalidades.
    - **Sem fotos:** o Ruby atende qualquer negócio, então a página mostra o funcionamento do próprio Ruby (interface em HTML e diagrama), nunca fotos de um ramo. Fotos só entram depois do lançamento, numa seção de casos com clientes reais e autorização.
    - **Vídeo:** fora desta fase; entra depois da Fase 4 (roadmap).
  - Componentes (`apps/web/components/landing/`): `site-header` (client só no menu do celular), `hero`, `chat-preview` (client, GSAP com `useGSAP` + `gsap.matchMedia()`), `how-it-works`, `features` + `feature-card` (selo via `ui/badge` do shadcn), `panel-preview` (`app-frame` reaproveitando `CallBoard`/`TodayAgenda` com `lib/demo-data.ts`), `audience` (client: escolha de segmento alimentando a prévia), `flow-diagram` (SVG), `pricing`, `faq` (`<details>` nativo), `closing-cta`, `site-footer`; `app/opengraph-image.tsx` com `next/og`.
  - Skills: `design-taste-frontend`, `gsap-react`/`gsap-core`/`gsap-timeline` (`gsap-scrolltrigger` só se o momento for seção fixada), `vercel-react-best-practices`, `shadcn`, `web-design-guidelines`.

- [x] **Step 1: E2E que falha** `landing.spec.ts`:
  - `"visitante sem sessão vê a landing no /"` (h1 visível, URL continua `/`, "Criar conta grátis" leva a `/cadastro`).
  - `"dono com sessão que abre / vai para /inicio"`.
  - `"painel sem sessão continua indo para o login"` (`/inicio` → `/entrar?next=%2Finicio`).
  - `"funcionalidade não entregue aparece como Em breve"` (ex.: card "Agendamento pelo WhatsApp" com "Em breve").
  - `"planos mostram os preços de PLANS"` (R$ 0, R$ 90, R$ 300).
  - `"escolher um segmento troca a conversa de exemplo"` (clicar "Clínica" mostra a saudação da clínica).
  - `"robots.txt bloqueia o painel"` (`GET /robots.txt` contém `Disallow: /inicio`).
- [x] **Step 2:** `npx -w @ruby/web playwright test e2e/landing.spec.ts` → falha.
- [x] **Step 3:** Implementar com a skill `design-taste-frontend`; depois `web-design-guidelines` na landing; corrigir.
- [x] **Step 4:** E2E inteiro → PASS (inclui `auth` e `onboarding`, que dependem do proxy); Biome e typecheck limpos.
- [x] **Step 5: Entregar sem commit** — `feat(web): public landing page at / and session redirect`.

---

### Task 3: Schema — conexão, contatos, conversas e mensagens ✅ (revisada em 2026-12-07)

**Files:**
- Create: `packages/db/src/schema/whatsapp.ts`, migração via `npm run db:generate` (nome `whatsapp`), `packages/shared/src/whatsapp.ts` (+ export no `index.ts`), `packages/shared/src/whatsapp.test.ts`
- Modify: `packages/db/src/schema/{index,relations}.ts`, `packages/db/src/schema.test.ts`, `apps/api/src/test/helpers.ts` (`TRUNCATED_TABLES`)

**Interfaces:**
- Produces (tabelas; colunas em snake_case no banco):
  - `whatsappConnection`: `id`, `tenantId` (**unique**), `wabaId` text, `phoneNumberId` text (**índice único parcial** `WHERE status = 'connected'`: linha desconectada não prende o número), `displayPhoneNumber` text, `verifiedName` text null, `accessTokenEnc` text null, `registrationPinEnc` text null, `coexistence` boolean default false, `status` text `connected|disconnected` (CHECK), `connectedAt`, `updatedAt` timestamptz.
  - `contact`: `id`, `tenantId`, `waId` text (dígitos, como a Meta envia), `phone` text (E.164 = `"+" + waId`), `profileName` text null (nome do perfil no WhatsApp, atualizado a cada mensagem), `name` text null (definido pelo dono ou pelo bot, Fase 4), `tags` text[] default `{}`, `optOutAt` timestamptz null, `createdAt`. Unique `(tenant_id, wa_id)`.
  - `conversation`: `id`, `tenantId`, `contactId` (cascade), `state` text default `'idle'`, `context` jsonb default `{}`, `botPausedUntil` timestamptz null, `lastInboundAt` timestamptz null, `lastMessageAt` timestamptz not null default now. Unique `(tenant_id, contact_id)` (uma conversa por contato nesta fase; a Fase 3 pode trocar). Índice `(tenant_id, last_message_at desc)`.
  - `message`: `id`, `tenantId`, `conversationId` (cascade), `direction` `inbound|outbound` (CHECK), `type` text (`text`, `interactive`, `image`, …), `body` text null, `payload` jsonb default `{}`, `waMessageId` text null **unique**, `status` `received|pending|sending|sent|delivered|read|failed|unknown` (CHECK), `error` text null, `claimedAt` timestamptz null (setada no claim `pending → sending` da Task 10; usada pelo reaper), `idempotencyKey` uuid null, `sentByUserId` text null → `user.id` set null, `createdAt` (para inbound: horário da Meta). Unique `(tenant_id, idempotency_key)`. Índice `(conversation_id, created_at)`.
  - Relações em `relations.ts`: tenant → many dos quatro; contact ↔ conversation; conversation → many message.
- Produces (`@ruby/shared`): `MESSAGE_MAX_LENGTH = 4096`; `replyInput = z.object({ body: z.string().trim().min(1).max(4096), idempotencyKey: z.uuid() })`; `connectWhatsAppInput = z.object({ code: z.string().min(1), wabaId: z.string().regex(/^\d+$/), phoneNumberId: z.string().regex(/^\d+$/), coexistence: z.boolean() })`; `manualConnectInput = z.object({ wabaId, phoneNumberId, displayPhoneNumber: z.string().min(1), accessToken: z.string().min(1) })`; DTOs `whatsappConnectionDto` (`{ status: "connected", displayPhoneNumber, verifiedName: string|null, coexistence } | { status: "disconnected" }`), `contactDto` (`id, phone, displayName` = `name ?? profileName ?? phone`, `optedOut: boolean`), `messageDto` (`id, direction, type, body: string|null, status, createdAt: string ISO`), `conversationSummaryDto` (`id, contact, lastMessage: messageDto|null, lastInboundAt: string|null, windowOpen: boolean`).

- [x] **Step 1: Testes que falham** em `schema.test.ts`: `"one WhatsApp connection per tenant and per connected phone_number_id"` (23505 nos dois casos); `"a disconnected row does not hold the phone_number_id"` (tenant A `disconnected` com o número + tenant B `connected` com o mesmo → insere); `"contact is unique per tenant and wa_id, not across tenants"`; `"wa_message_id is globally unique"`; `"idempotency_key is unique per tenant"`; `"rejects unknown message direction and status"` (23514); `"deleting the tenant removes connection, contacts, conversations and messages"`. Em `whatsapp.test.ts` (shared): `replyInput` rejeita corpo só com espaços e com 4097 chars; `connectWhatsAppInput` rejeita `phoneNumberId` com letras.
- [x] **Step 2:** `npm test -w @ruby/db -w @ruby/shared` → falham.
- [x] **Step 3:** Escrever schema, relações e Zod; `npm run db:generate` (conferir o SQL gerado: CHECKs, uniques, o índice único parcial de `phone_number_id` com `WHERE status = 'connected'`, FKs com cascade). Adicionar as quatro tabelas em `TRUNCATED_TABLES`.
- [x] **Step 4:** Testes de db, shared e api → PASS; `npm ls drizzle-orm drizzle-kit` só rc.5.
- [x] **Step 5: Entregar sem commit** — `feat(db): whatsapp connection, contacts, conversations and messages`.

---

### Task 4: Cliente da Cloud API e chamadas do Embedded Signup ✅ (revisada em 2026-12-07)

**Files:**
- Create: `apps/api/src/integrations/whatsapp/{errors,client,graph}.ts` e `client.test.ts`, `graph.test.ts`

**Interfaces:**
- Produces:
  - `errors.ts`: porta literal de `MARIANA/integrations/whatsapp/whatsapp-errors.ts` (`WhatsAppSendError` com `kind: "permanent"|"retryable"|"uncertain"`, `classifyWhatsAppHttpError(status, body)`).
  - `client.ts`: `type GraphConfig = { baseUrl: string; apiVersion: string; timeoutMs: number }`; `class WhatsAppClient { constructor(opts: GraphConfig & { accessToken: string; phoneNumberId: string }); sendText(to: string, body: string): Promise<{ waMessageId: string }> }`. Porta de `MARIANA/integrations/whatsapp/whatsapp-client.ts` (mesmo `raceAbort`, timeout e erro de rede → `uncertain`), trocando `env` por parâmetros e `console` por nada (o chamador loga). `sendReplyButtonsMessage` fica para a Fase 3.
  - `graph.ts` (todas recebem `GraphConfig` como 1º argumento):
    - `exchangeCode(cfg, { appId, appSecret, code }): Promise<string>` → `GET {base}/{v}/oauth/access_token?client_id&client_secret&code`, devolve `access_token`.
    - `subscribeApp(cfg, { wabaId, accessToken }): Promise<void>` → `POST /{wabaId}/subscribed_apps`.
    - `registerPhone(cfg, { phoneNumberId, accessToken, pin }): Promise<void>` → `POST /{phoneNumberId}/register` com `{ messaging_product: "whatsapp", pin }`.
    - `getPhoneNumber(cfg, { phoneNumberId, accessToken }): Promise<{ displayPhoneNumber: string; verifiedName: string | null }>` → `GET /{phoneNumberId}?fields=display_phone_number,verified_name`.
    - Falha HTTP em qualquer uma → `class GraphError extends Error { status: number; providerCode?: number }`.

- [x] **Step 1: Testes que falham** (com `vi.spyOn(globalThis, "fetch")`):
  - `client.test.ts`: `"sends text to {base}/{version}/{phoneNumberId}/messages with bearer token"` (confere URL, header `Authorization: Bearer tok`, corpo `{ messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: false } }`, retorno `{ waMessageId: "wamid.X" }`); `"classifies 429 and 408 as retryable, 5xx as uncertain, 400 as permanent"` (decisão do controlador em 2026-12-07: todo 5xx da Meta é `uncertain`, porque 502/504 podem chegar depois de a Meta aceitar o envio; `retryable` só 429 e 408 — anti-objetivo de mensagem duplicada); `"times out as uncertain"` (fetch que nunca resolve, `timeoutMs: 20` → `kind === "uncertain"`); `"network error is uncertain"`.
  - `graph.test.ts`: um teste por função conferindo método, URL e corpo; `exchangeCode` com 400 → `GraphError` com `status 400`.
- [x] **Step 2:** Rodar → falham.
- [x] **Step 3:** Implementar. Antes, conferir na documentação atual da Meta (Embedded Signup e Cloud API) os caminhos acima e a versão `v24.0`; se a doc divergir, seguir a doc e registrar no plano.
- [x] **Step 4:** PASS.
- [x] **Step 5: Entregar sem commit** — `feat(api): whatsapp cloud api client and embedded signup graph calls`.

---

### Task 5: Fila pg-boss e worker

**Files:**
- Create: `apps/api/src/queue/{jobs,boss}.ts`, `apps/api/src/queue/boss.test.ts`, `apps/api/src/worker.ts`, `apps/api/src/standalone.ts`, `apps/api/src/modules/whatsapp/webhook-payload.ts` (só os schemas de mensagem e status)
- Modify: `apps/api/package.json` (dep `pg-boss@^12` e scripts), `apps/api/src/app.ts` (`AppDeps` ganha `queue`), `apps/api/src/server.ts`, `apps/api/src/test/helpers.ts`

**Interfaces:**
- Produces:
  - `jobs.ts`:
    ```ts
    export type InboundJob = { phoneNumberId: string; message: WebhookMessage; profileName: string | null };
    export type StatusJob = { phoneNumberId: string; status: WebhookStatus };
    export type OutboundJob = { tenantId: string; messageId: string };
    export type JobData = { "inbound.process": InboundJob; "status.process": StatusJob; "outbound.send": OutboundJob; "outbound.reap": Record<string, never> };
    export type JobName = keyof JobData;
    export interface Queue { send<N extends JobName>(name: N, data: JobData[N], opts?: { singletonKey?: string }): Promise<void> }
    export function isLastAttempt(job: { retryCount: number; retryLimit: number }): boolean;
    ```
    `outbound.reap` é o job agendado (cron) do reaper da Task 10; ninguém o envia por `send`. `isLastAttempt` → `retryCount >= retryLimit`; usado pelos handlers das Tasks 8 e 10.
    `WebhookMessage` e `WebhookStatus` são `z.infer` dos schemas de `modules/whatsapp/webhook-payload.ts`, criado nesta task só com os schemas (mensagem `{ id, from, timestamp, type, text?: { body }, interactive?: { type, button_reply?: { id, title }, list_reply?: { id, title } } }`; status `{ id, status, timestamp, recipient_id, errors?: [{ code, title }] }`); a Task 7 acrescenta o envelope do payload e os testes.
  - `boss.ts`: `createBossQueue(databaseUrl: string, opts?: { maintenance?: boolean }): Promise<Queue & { boss: PgBoss; stop(): Promise<void> }>` — inicia o pg-boss (schema `pgboss`), cria as filas com `retryLimit: 5`, `retryBackoff: true`, `retryDelay: 2` e **`policy` explícita**. No pg-boss 10+ a deduplicação por `singletonKey` depende da policy: segundo a doc do pg-boss 12 (12.41, `docs/api/queues.md`), `standard` não tem índice por `singletonKey` (não deduplica); `exclusive` permite um job por chave somando `created`, `retry` e `active`, e um `send` com chave ocupada devolve `null`. **Escolha: `exclusive`** em `inbound.process`, `status.process` e `outbound.send` (`short` deixaria um segundo job entrar enquanto o primeiro está ativo ou em `retry`); `outbound.reap` também com `exclusive` (uma rodada do reaper por vez). Conferir na doc da versão instalada antes de implementar; se divergir, seguir a doc e registrar aqui. `singletonKey` repassado ao `send`.
    - Dedupe por `singletonKey` é **só otimização**: a garantia de "uma vez só" fica no banco (`wa_message_id` único no inbound, claim `pending → sending` no outbound).
    - `maintenance` (default `true`): com `false` (processo só HTTP, `server.ts`), o pg-boss sobe com `supervise: false` e `schedule: false`; manutenção e cron só em `worker.ts`/`standalone.ts`.
  - `worker.ts`: `startWorker({ db, env, queue }): Promise<void>`, nesta task sem handlers; as Tasks 8 e 10 registram os seus. Todo handler usa `boss.work(name, { includeMetadata: true }, handler)` — sem `includeMetadata` o job não traz `retryLimit`, e as Tasks 8 e 10 precisam de `isLastAttempt(job)`. Executado direto (`start:worker`), cria a fila e chama `startWorker`.
  - `buildApp({ db, env, queue })`; `app.decorate("queue", queue)`.
  - `test/helpers.ts`: `recordingQueue(): Queue & { sent: Array<{ name: JobName; data: unknown; singletonKey?: string }> }`; `testApp(envOverrides = {}, { queue } = {})` usa `recordingQueue()` por padrão e expõe `app.queue`.
  - Scripts de `@ruby/api`: `"dev": "tsx watch --env-file-if-exists=../../.env src/standalone.ts"`, `"start": "tsx --env-file-if-exists=../../.env src/server.ts"`, `"start:worker": "tsx --env-file-if-exists=../../.env src/worker.ts"`, `"start:standalone": "tsx --env-file-if-exists=../../.env src/standalone.ts"`.

- [ ] **Step 1: Teste que falha** `boss.test.ts` (banco `ruby_test`): `"delivers a sent job to its worker once"` — `createBossQueue`, `boss.work("inbound.process", handler)`, `send` duas vezes com o mesmo `singletonKey` → handler chamado uma vez (aguardar com poll de até 5 s); `"handlers receive retry metadata"` — job que lança na 1ª vez chega na 2ª com `retryCount === 1` (e `retryLimit` presente); `stop()` no fim.
- [ ] **Step 2:** Rodar → falha.
- [ ] **Step 3:** Implementar seguindo a documentação do pg-boss 12 (handlers recebem um array de jobs). `server.ts` cria a fila real com `{ maintenance: false }`; `standalone.ts` cria com manutenção e também chama `startWorker`. Encerrar a fila no `SIGTERM`. A partir daqui `npm run dev` sobe o worker junto (precisa de Postgres e cria o schema `pgboss` no primeiro start); a Task 13 documenta no README.
- [ ] **Step 4:** PASS; `npm run start:standalone -w @ruby/api` sobe e `/health` responde (parar o processo em seguida).
- [ ] **Step 5: Entregar sem commit** — `feat(api): pg-boss queue and worker entrypoint`.

---

### Task 6: Conexão do WhatsApp (API)

**Files:**
- Create: `apps/api/src/modules/whatsapp/{connection-repo,connection-routes}.ts`, `connection.test.ts`
- Modify: `apps/api/src/app.ts` (registrar rotas)

**Interfaces:**
- Consumes: `encryptSecret`, `graph.ts`, `requireAuth`/`requireTenant`.
- Produces:
  - `connection-repo.ts`: `findConnection(db, tenantId)`; `findConnectedByPhoneNumberId(db, phoneNumberId): Promise<{ tenantId: string; accessTokenEnc: string; phoneNumberId: string } | null>` (só `status = 'connected'`); `upsertConnection(db, tenantId, values)`; `disconnect(db, tenantId)` (status `disconnected`, apaga `accessTokenEnc`).
  - `GET /v1/whatsapp/connection` → `whatsappConnectionDto`.
  - `POST /v1/whatsapp/connection` (`connectWhatsAppInput`) → `exchangeCode` → `subscribeApp` → se `coexistence === false`, `registerPhone` com PIN aleatório de 6 dígitos (guardado em `registrationPinEnc`) → `getPhoneNumber` → upsert `connected` → 200 com o DTO. `GraphError` → 502 `{ error: "whatsapp_connect_failed" }`.
  - `POST /v1/whatsapp/connection/manual` (`manualConnectInput`) — só existe se `WHATSAPP_MANUAL_CONNECT` for true (número de teste da Meta em dev e E2E); grava sem chamar a Graph.
  - `DELETE /v1/whatsapp/connection` → 204.
  - `phoneNumberId` **conectado** (`status = 'connected'`) em outro tenant → 409 `{ error: "phone_in_use" }` (em qualquer das duas rotas de conexão); linha `disconnected` de outro tenant não bloqueia. Checagem antes de `exchangeCode`; corrida simultânea cai no índice único parcial (23505 → 409 `phone_in_use`).

- [ ] **Step 1: Testes que falham** (`fetch` mockado por URL):
  - `"connects through embedded signup and stores the token encrypted"`: POST → 200 `{ status: "connected", displayPhoneNumber: "+55 11 99999-0000", coexistence: false }`; linha no banco com `accessTokenEnc` diferente do token e `decryptSecret` devolvendo o token; chamadas a `oauth/access_token`, `subscribed_apps`, `register` e ao número, nessa ordem.
  - `"coexistence skips phone registration"`: sem chamada a `/register`.
  - `"graph failure returns 502 and stores nothing"`.
  - `"a phone number connected to another business is refused"` → 409 `phone_in_use`.
  - Review Focus #7 — `"a number disconnected by one business can be connected by another"` (A conecta e desconecta; B conecta o mesmo `phoneNumberId` → 200).
  - `"disconnect drops the token"` → depois, GET dá `{ status: "disconnected" }` e `accessTokenEnc` é null.
  - `"manual connect is not registered unless enabled"` → 404 com `WHATSAPP_MANUAL_CONNECT` false.
  - Isolamento: GET/DELETE com `x-tenant-id` de outro negócio → 404; sem sessão → 401.
- [ ] **Step 2:** Rodar → falham.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Entregar sem commit** — `feat(api): whatsapp connection via embedded signup`.

---

### Task 7: Webhook da Meta

**Files:**
- Create: `apps/api/src/integrations/whatsapp/signature.ts` (+ teste), `apps/api/src/modules/whatsapp/webhook-routes.ts`, `webhook.test.ts`
- Modify: `apps/api/src/modules/whatsapp/webhook-payload.ts` (envelope), `apps/api/src/app.ts`

**Interfaces:**
- Consumes: `safeEqual`, `app.queue`, env `META_APP_SECRET` e `WHATSAPP_WEBHOOK_VERIFY_TOKEN`.
- Produces:
  - `verifyWebhookSignature({ rawBody: Buffer, secret, signatureHeader }): boolean` — porta literal de `MARIANA/utils/verify-webhook-signature.ts`.
  - `webhookPayload` (Zod, `.passthrough()` nos objetos): `{ object: string, entry: [{ id, changes: [{ field, value: { metadata: { phone_number_id }, contacts?: [{ wa_id, profile?: { name } }], messages?: WebhookMessage[], statuses?: WebhookStatus[] } }] }] }`.
  - Webhook desligado: se `META_APP_SECRET` ou `WHATSAPP_WEBHOOK_VERIFY_TOKEN` estiver vazio, GET e POST `/webhooks/whatsapp` respondem 503 `{ error: "whatsapp_webhook_disabled" }` sem validar nem enfileirar (HMAC com chave vazia é forjável; `safeEqual("", "")` aceitaria qualquer token).
  - `GET /webhooks/whatsapp`: `hub.mode === "subscribe"` e `safeEqual(hub.verify_token, env)` → 200 texto `hub.challenge`; senão 403.
  - `POST /webhooks/whatsapp`: plugin encapsulado com `addContentTypeParser("application/json", { parseAs: "buffer" })` guardando `request.rawBody`; assinatura inválida/ausente → 401; payload fora do schema → 200 `{ ignored: true }` (não fazer a Meta repetir lixo); para cada `change` com `field === "messages"`: cada mensagem → `queue.send("inbound.process", { phoneNumberId, message, profileName }, { singletonKey: message.id })` (o `profileName` é o do `contacts[]` com o mesmo `wa_id`); cada status → `queue.send("status.process", …, { singletonKey: \`${status.id}:${status.status}\` })`; responde 200 `{ received: true }`. Outros `field` (ex.: `smb_message_echoes`, Fase 3) são ignorados.
  - A rota fica fora do rate limit por IP (`config: { rateLimit: false }`): a Meta manda rajadas do mesmo IP e a assinatura já autentica.
  - O hook de sessão global já ignora `/webhooks/*` e `/health` (`skipsSessionLookup` em `apps/api/src/auth/plugin.ts`, 2026-12-07): o webhook não gasta consulta de sessão. Não registrar a rota de forma que dependa de `request.session`.

- [ ] **Step 1: Testes que falham** (corpo assinado com HMAC do segredo de teste):
  - `signature.test.ts`: válida → true; header sem `sha256=`, hex curto, hex inválido, segredo errado → false.
  - `"verifies the subscription challenge"` e `"refuses a wrong verify token"` (403).
  - `"enqueues one inbound job per message with the wamid as singleton key"` (payload com 2 mensagens → `app.queue.sent` com 2 itens `inbound.process`, `profileName` preenchido).
  - `"enqueues status updates"`.
  - `"rejects a missing or invalid signature and enqueues nothing"` (401).
  - Review Focus #2 — `"checks the signature over the raw bytes"`: corpo com `"Olá 👋 é"` assinado como enviado → 200; o mesmo JSON re-serializado com espaços diferentes e a assinatura original → 401.
  - `"is not rate limited per IP"`: 150 POSTs assinados do mesmo `remoteAddress` → todos 200.
  - Review Focus #6 — `"is disabled without app secret or verify token"`: com cada um vazio, GET e POST → 503 e `app.queue.sent` vazio, inclusive com corpo assinado com chave vazia.
- [ ] **Step 2:** Rodar → falham.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Entregar sem commit** — `feat(api): signed whatsapp webhook enqueuing inbound and status jobs`.

---

### Task 8: Processar mensagens recebidas e status

**Files:**
- Create: `apps/api/src/modules/whatsapp/{compliance,inbound}.ts`, `compliance.test.ts`, `inbound.test.ts`, `apps/api/src/modules/conversations/repo.ts`
- Modify: `apps/api/src/worker.ts` (registrar `inbound.process` e `status.process`)

**Interfaces:**
- Consumes: `findConnectedByPhoneNumberId`, schema da Task 3, `InboundJob`/`StatusJob`.
- Produces:
  - `compliance.ts`: `isOptOutRequest(text: string): boolean` (porta literal do padrão de `MARIANA/services/conversations/whatsapp-compliance.ts`); `WINDOW_MS = 24 * 60 * 60 * 1000`; `evaluateOutbound({ at, lastInboundAt, optOutAt }): { allowed: true } | { allowed: false; reason: "window_closed" | "opted_out" }` (só mensagem livre; templates na Fase 5).
  - `processInbound(db: Db, job: InboundJob): Promise<"stored" | "duplicate" | "unknown_number">`, em uma transação:
    1. tenant por `findConnectedByPhoneNumberId`; ausente → `"unknown_number"` (log `warn` sem dados do cliente; não lança, para não repetir).
    2. upsert `contact` por `(tenantId, waId = message.from)` com `INSERT … ON CONFLICT DO UPDATE` (nunca select-then-insert), `phone = "+" + from`, atualiza `profileName` se veio.
    3. upsert `conversation` por `(tenantId, contactId)`, também com `INSERT … ON CONFLICT DO UPDATE`.
    4. insert `message` (`direction inbound`, `status received`, `createdAt = new Date(Number(timestamp) * 1000)`, `body` = `text.body` ou o `title` de `button_reply`/`list_reply`, senão null; `payload` = mensagem crua) com `ON CONFLICT (wa_message_id) DO NOTHING`; nada inserido → `"duplicate"` e não mexe na conversa.
    5. `lastInboundAt = max(atual, createdAt)`, `lastMessageAt = max(atual, createdAt)`.
    6. Opt-out, só se a mensagem for a mais recente (`createdAt >= lastInboundAt` anterior; mensagem antiga atrasada não mexe no opt-out): corpo que casa `isOptOutRequest` → `optOutAt = createdAt`; qualquer outra mensagem do cliente → `optOutAt = null` (ele voltou a falar).
  - `processStatus(db: Db, job: StatusJob, opts: { lastAttempt: boolean }): Promise<void>` — o handler no `worker.ts` passa `lastAttempt: isLastAttempt(job)` (Task 5). Atualiza `message` por `wa_message_id` (e tenant da conexão) só se avançar: ordem `sent < delivered < read`; `failed` vale sobre `pending|sending|sent` (mensagem `unknown` nunca tem `wa_message_id`, o webhook não a encontra), guardando `errors[0].title` em `error`; nunca regride.
    - Mensagem não encontrada pelo `wa_message_id` no tenant da conexão → **lança** (o pg-boss repete com backoff), cobrindo o status que chega antes do UPDATE do worker de envio; com `lastAttempt: true` termina sem erro (status de mensagem que o Ruby não conhece, ex.: enviada pelo app na coexistência).

- [ ] **Step 1: Testes que falham**:
  - `compliance.test.ts`: `"pare"`, `"Não quero mais receber"`, `"STOP"` → true; `"para que horas abre?"`, `"quero cancelar meu horário"` → false; `evaluateOutbound` aberto com 23h59, fechado com 24h01, opt-out vence a janela.
  - `inbound.test.ts`: `"stores contact, conversation and message"` (DTO-relevantes conferidos no banco); Review Focus #1 — `"the same wamid twice is stored once"` (segunda chamada → `"duplicate"`, 1 linha); Review Focus #5 — `"drops messages for a disconnected or unknown phone_number_id"` (conexão `disconnected` → `"unknown_number"`, nenhuma linha em nenhum tenant); `"routes by phone_number_id to the right tenant"` (dois tenants conectados, cada mensagem cai no seu); `"button and list replies keep their title as body"`; `"unsupported types are stored with a null body"`; `"an older message arriving late does not move lastInboundAt back"`; `"opt-out is set by 'pare' and cleared by a later message"`; `"a late older message does not undo an opt-out"` (grava "pare" com timestamp T, depois "oi" com T-60s → `optOutAt` continua setado); `"two jobs for the same new contact in parallel create one contact and one conversation"` (`Promise.all`).
  - `processStatus`: `"status only moves forward"` (read depois delivered → fica read); `"failed keeps the error title"`; `"status for another tenant's wamid is ignored"` (com `lastAttempt: false` lança; nada é alterado no outro tenant); Review Focus #9 — `"a status for a message not yet stored throws so the job retries"` e `"on the last attempt an unknown wamid is ignored"` (`lastAttempt: true` → resolve sem erro, nada alterado).
- [ ] **Step 2:** Rodar → falham.
- [ ] **Step 3:** Implementar e registrar os dois handlers no `worker.ts` (com `includeMetadata: true`; job que lança é repetido pelo pg-boss; `"duplicate"` e `"unknown_number"` terminam com sucesso).
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Entregar sem commit** — `feat(api): process inbound whatsapp messages and delivery statuses`.

---

### Task 9: API de conversas e resposta manual

**Files:**
- Create: `apps/api/src/modules/conversations/routes.ts`, `conversations.test.ts`
- Modify: `apps/api/src/modules/conversations/repo.ts`, `apps/api/src/app.ts`

**Interfaces:**
- Consumes: `evaluateOutbound`, `findConnection`, `app.queue`, DTOs/inputs da Task 3.
- Produces:
  - `GET /v1/conversations?before=<ISO>` → `conversationSummaryDto[]`, 50 por página, ordem `lastMessageAt desc`; `windowOpen` calculado com `evaluateOutbound` no momento da resposta.
  - `GET /v1/conversations/:id/messages?before=<ISO>` → `{ conversation: conversationSummaryDto, messages: messageDto[] }` (últimas 100, em ordem crescente).
  - `POST /v1/conversations/:id/messages` (`replyInput`), nesta ordem:
    - conversa de outro tenant ou id malformado → 404;
    - **primeiro** procura mensagem existente com a mesma `(tenant_id, idempotency_key)`: se existe e é da mesma conversa → 202 com ela, sem enfileirar (mesmo que a janela tenha fechado depois); se é de outra conversa → 422 `{ error: "idempotency_key_reused" }`;
    - só então as checagens 409: WhatsApp não conectado → 409 `{ error: "whatsapp_disconnected" }`; fora da janela → 409 `{ error: "window_closed" }`; opt-out → 409 `{ error: "opted_out" }`;
    - insere `message` (`outbound`, `type text`, `status pending`, `sentByUserId`, `idempotencyKey`) com `ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`; se já existia, devolve a existente sem enfileirar;
    - nova → `queue.send("outbound.send", { tenantId, messageId }, { singletonKey: messageId })`, atualiza `lastMessageAt`;
    - 202 com `messageDto`.

- [ ] **Step 1: Testes que falham** (fixtures inseridas direto no banco):
  - `"lists conversations newest first with windowOpen"`; `"paginates with before"`.
  - `"returns the thread in chronological order"`.
  - `"queues a reply inside the 24h window"` → 202, mensagem `pending`, um job `outbound.send` com `singletonKey` = id.
  - Review Focus #3 — `"the same idempotencyKey twice sends once"` → as duas respostas têm o mesmo `id`; `app.queue.sent` com 1 item; 1 linha.
  - `"a retried request after the window closed returns the accepted message"` (aceita dentro da janela; janela fecha; mesmo POST → 202 com a mesma mensagem, nada novo enfileirado); `"an idempotencyKey reused on another conversation is 422"`.
  - `"refuses a reply after the window closed"` (último inbound há 24h01 → 409 `window_closed`, nada gravado); `"refuses when the contact opted out"`; `"refuses when WhatsApp is disconnected"`.
  - Review Focus #5 — `"another tenant's conversation is 404"` para os três endpoints; sem sessão → 401.
- [ ] **Step 2:** Rodar → falham.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Entregar sem commit** — `feat(api): conversations api and manual reply within the 24h window`.

---

### Task 10: Envio (`outbound.send`)

**Files:**
- Create: `apps/api/src/modules/whatsapp/outbound.ts`, `outbound.test.ts`
- Modify: `apps/api/src/worker.ts`

**Interfaces:**
- Consumes: `WhatsAppClient`, `WhatsAppSendError`, `decryptSecret`, `findConnection`.
- Produces: `processOutbound(deps: { db: Db; env: Env; clientFor?: (c: { accessToken: string; phoneNumberId: string }) => Pick<WhatsAppClient, "sendText"> }, job: OutboundJob): Promise<"sent" | "skipped" | "failed" | "unknown">`:
  1. reivindica: `UPDATE message SET status='sending', claimed_at=now() WHERE id=$1 AND tenant_id=$2 AND status='pending' RETURNING *`; nada → `"skipped"` (já enviada, incerta ou falha).
  2. conexão ausente/desconectada → `failed` com `error = "whatsapp_disconnected"`.
  3. `sendText(contact.waId, body)`:
     - ok → `status sent`, `waMessageId`;
     - `retryable` → volta para `pending` e **relança** (o pg-boss repete com backoff; na última tentativa, o handler marca `failed`);
     - `permanent` → `failed` com `error` = `"HTTP <status>"` (sem corpo da Meta);
     - `uncertain` → `unknown`, não relança.
- Produces (reaper, no mesmo `outbound.ts`): `reapStuckSends(db: Db, now: Date): Promise<number>` → `UPDATE message SET status='unknown', error='send_interrupted' WHERE status='sending' AND claimed_at < now - 2 min`, devolve quantas mudou. Registrado no `worker.ts` como o job `outbound.reap` (Task 5) com `boss.schedule("outbound.reap", "* * * * *")` (cada minuto). Cobre o worker que cai entre reivindicar e enviar: a mensagem vira "Envio não confirmado" e nunca é reenviada.
- Copy de `"sending"` ("Enviando") e `"unknown"` ("Envio não confirmado") no painel já está na Task 12; manter.
- [ ] **Step 1: Testes que falham** (`clientFor` falso):
  - `"sends a pending message and stores the wamid"`.
  - `"a second run of the same job does not send again"` (segunda chamada → `"skipped"`, `sendText` chamado 1 vez).
  - Review Focus #4 — `"an uncertain send becomes unknown and is never retried"` (`kind uncertain` → `unknown`; nova chamada → `"skipped"`).
  - `"retryable errors put the message back to pending and throw"`.
  - `"permanent errors mark failed"`; `"a disconnected WhatsApp marks failed"`.
  - Review Focus #8 — `"a send stuck in sending for over 2 minutes becomes unknown"` (`claimedAt` de 3 min atrás → `reapStuckSends` devolve 1, `status unknown`, `error send_interrupted`; `processOutbound` depois → `"skipped"`, `sendText` não chamado); `"a recent sending is left alone"` (`claimedAt` de 30 s atrás → continua `sending`).
- [ ] **Step 2:** Rodar → falham.
- [ ] **Step 3:** Implementar e registrar o handler (com `includeMetadata: true`; na última tentativa, `isLastAttempt(job)` da Task 5, um `retryable` vira `failed`) e o agendamento de `outbound.reap`.
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Entregar sem commit** — `feat(api): outbound whatsapp sender with idempotent claim`.

---

### Task 11: Tela de Integrações (Embedded Signup)

**Files:**
- Create: `apps/web/app/(painel)/integracoes/{page,actions}.ts(x)`, `apps/web/components/whatsapp/{connect-button,connection-card}.tsx`, `apps/web/e2e/fake-graph.mjs`, `apps/web/e2e/whatsapp.spec.ts`
- Modify: `apps/web/components/painel/sidebar.tsx` (itens "Conversas" no NAV principal e "Integrações" em Configurações), `apps/web/app/(painel)/inicio/page.tsx` (passo "WhatsApp" do checklist real, `href: "/integracoes"`), `apps/web/playwright.config.ts`, `.env.example`

**Interfaces:**
- Consumes: `GET/POST/DELETE /v1/whatsapp/connection`, `/manual`.
- Produces:
  - Env do web: `NEXT_PUBLIC_META_APP_ID`, `NEXT_PUBLIC_META_ES_CONFIG_ID` (configuração do Embedded Signup criada pelo Davi no app da Meta), `NEXT_PUBLIC_META_GRAPH_API_VERSION` (default `v24.0`).
  - Server actions: `connectWhatsApp(input: ConnectWhatsAppInput): Promise<ActionResult<WhatsAppConnectionDto>>`, `disconnectWhatsApp(): Promise<ActionResult<null>>` (mesmo padrão `run()` de `configuracoes/actions.ts`).
  - `ConnectButton` (client): carrega `https://connect.facebook.net/pt_BR/sdk.js` só ao montar; `FB.login(cb, { config_id, response_type: "code", override_default_response_type: true, extras: { setup: {}, featureType: "whatsapp_business_app_onboarding", sessionInfoVersion: "3" } })` quando o dono escolhe "Usar o número do meu app WhatsApp Business" (coexistência; é o padrão) e sem `featureType` quando escolhe "Número novo". Ouve `message` de origem `*.facebook.com` com `type === "WA_EMBEDDED_SIGNUP"`: `FINISH`/`FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING` dão `waba_id` e `phone_number_id`; `CANCEL` volta ao estado inicial sem erro. Com `code` + ids → `connectWhatsApp`. Notas:
    - O `code` do callback do `FB.login` e o evento `message` (`WA_EMBEDDED_SIGNUP`) chegam em ordem não garantida: guardar os dois e chamar `connectWhatsApp` só quando ambos chegarem.
    - O callback do `FB.login` não pode ser `async` (exigência do SDK).
    - O `code` vale ~30 s: trocar imediatamente.
    - `event: "ERROR"` → erro genérico; `FINISH_ONLY_WABA` (sem número) → "Escolha ou adicione um número de WhatsApp para concluir."
    Sem `NEXT_PUBLIC_META_APP_ID` → botão desabilitado com "Conexão com a Meta não configurada neste ambiente."
  - Copy: título "Integrações"; card "WhatsApp" com estados "Não conectado" / "Conectado · {displayPhoneNumber}" (+ "Coexistência com o app WhatsApp Business" quando for o caso); botões "Conectar WhatsApp" e "Desconectar" (com confirmação "Desconectar o WhatsApp? O Ruby para de receber e enviar mensagens até você conectar de novo."); erros: 409 `phone_in_use` → "Este número já está conectado a outro negócio no Ruby."; demais → "Não foi possível conectar o WhatsApp. Tente de novo."
  - `fake-graph.mjs`: servidor `node:http` na porta 3999 que responde `POST /v24.0/:id/messages` com `{ messaging_product: "whatsapp", contacts: [...], messages: [{ id: "wamid.fake-<n>" }] }` e 404 no resto. Playwright: novo `webServer` com ele; a API do E2E passa a usar `start:standalone` com `META_GRAPH_BASE_URL=http://localhost:3999`, `WHATSAPP_MANUAL_CONNECT=true`, `META_APP_SECRET` e `WHATSAPP_WEBHOOK_VERIFY_TOKEN` fixos e `TOKEN_ENCRYPTION_KEY` de teste.

- [ ] **Step 1: E2E que falha** `whatsapp.spec.ts`: `"integrações mostra não conectado e o checklist aponta para lá"`; `"número conectado aparece e pode ser desconectado"` (conecta via `/v1/whatsapp/connection/manual` de dentro da página, recarrega, vê "Conectado · +55 11 99999-0000", desconecta confirmando, vê "Não conectado").
- [ ] **Step 2:** `npx -w @ruby/web playwright test e2e/whatsapp.spec.ts` → falha.
- [ ] **Step 3:** Implementar. Rodar `web-design-guidelines` e o `/audit` do Impeccable na tela; corrigir.
- [ ] **Step 4:** E2E inteiro → PASS. Teste manual do Embedded Signup real fica com o Davi (precisa do app da Meta configurado).
- [ ] **Step 5: Entregar sem commit** — `feat(web): integrations page with whatsapp embedded signup`.

---

### Task 12: Telas de Conversas

**Files:**
- Create: `apps/web/app/(painel)/conversas/{page,actions}.ts(x)`, `apps/web/app/(painel)/conversas/[id]/page.tsx`, `apps/web/components/conversations/{conversation-list,message-thread,reply-box,auto-refresh}.tsx`
- Modify: `apps/web/e2e/whatsapp.spec.ts`

**Interfaces:**
- Consumes: `GET /v1/conversations`, `GET/POST /v1/conversations/:id/messages`.
- Produces:
  - `sendReply(conversationId: string, input: ReplyInput): Promise<ActionResult<MessageDto> | { ok: false; reason: "window_closed" | "opted_out" | "whatsapp_disconnected" }>`.
  - `ReplyBox` gera a `idempotencyKey` (`crypto.randomUUID()`) ao começar um rascunho e só troca depois de um envio aceito — um duplo clique ou um reenvio após erro de rede manda a mesma chave.
  - `AutoRefresh` (client): `router.refresh()` a cada 5 s enquanto `document.visibilityState === "visible"`.
  - Copy: lista vazia "Nenhuma conversa ainda. Quando um cliente mandar mensagem para o seu WhatsApp, ela aparece aqui." (com link para Integrações se desconectado); status de saída: `pending`/`sending` "Enviando", `sent` "Enviada", `delivered` "Entregue", `read` "Lida", `failed` "Não enviada", `unknown` "Envio não confirmado"; tipo sem texto: "Mensagem do tipo {type} (ainda não exibida no Ruby)"; janela fechada: caixa desabilitada com "A janela de 24 horas fechou. Você poderá responder quando o cliente mandar uma nova mensagem."; opt-out: "Este cliente pediu para não receber mensagens."
  - Horários exibidos no fuso do negócio (`tenant.timezone`), com `Intl.DateTimeFormat("pt-BR")`.

- [ ] **Step 1: E2E que falha** (mensagem do cliente entra por um POST assinado em `/webhooks/whatsapp`, HMAC calculado no teste com o `META_APP_SECRET` do E2E; o worker do `standalone` processa):
  - `"mensagem recebida aparece na lista e no histórico"` (espera até 10 s a conversa com "Olá, quero agendar").
  - `"responder dentro da janela envia e mostra Enviada"` (texto aparece; status chega em "Enviada" via fake Graph).
  - `"duplo clique em Enviar manda uma mensagem só"` (Review Focus #3 no web).
  - `"janela fechada desabilita a resposta"` (mensagem com `timestamp` de 25h atrás).
- [ ] **Step 2:** Rodar → falha.
- [ ] **Step 3:** Implementar. `web-design-guidelines` e `/audit` do Impeccable nas duas telas; corrigir.
- [ ] **Step 4:** E2E inteiro → PASS.
- [ ] **Step 5: Entregar sem commit** — `feat(web): conversations list, thread and manual reply`.

---

### Task 13: CI, documentação e verificação final da fase

**Files:**
- Modify: `.github/workflows/ci.yml` (envs novos), `README.md` (worker, `start:standalone`, envs da Meta, como apontar o webhook de dev com um túnel; que `npm run dev` sobe HTTP + worker (pg-boss); que sem `META_APP_SECRET`/`WHATSAPP_WEBHOOK_VERIFY_TOKEN` o webhook responde 503), `docs/plans/2026-11-16-ruby-roadmap.md` (status da Fase 2), este plano (status), `apps/web/lib/landing-content.ts` (regra da landing)

- [ ] **Step 0: Atualizar a landing** (regra da landing, roadmap): passar para `available` só o que esta fase entregou e o E2E cobre (conexão do WhatsApp com coexistência; conversas e resposta manual pelo painel); revisar FAQ e textos afetados; ajustar o E2E de `landing.spec.ts` se um card mudou de selo.
- [ ] **Step 1:** Rodar a sequência do CI localmente (`superpowers:verification-before-completion`): Biome, typecheck, `npm test --workspaces --if-present`, Playwright → tudo verde.
- [ ] **Step 2:** `superpowers:requesting-code-review` da fase inteira por um subagente `opus` (diff desde o commit de início da fase até o working tree, spec 9.4 item 11); Críticos e Importantes corrigidos por um implementador e revisados de novo.
- [ ] **Step 3: Entregar sem commit** — `chore: phase 2 ci and docs`. Parar e aguardar o Davi commitar e revisar antes do plano da Fase 3.

---

## Fora desta fase (registrado para não virar escopo)

- Menu guiado, máquina de estados, pausa do bot e echoes da coexistência (`smb_message_echoes`): Fase 3.
- Sincronização de contatos e histórico do app (`smb_app_state_sync`): avaliar na Fase 3, junto dos echoes. A Meta só aceita pedir essa sincronização até 24h depois do onboarding: sem impacto enquanto só houver número de teste, mas precisa estar pronta (Fase 3) antes do primeiro cliente real conectar com coexistência.
- Contagem de atendimentos e limite do plano (8.4 passo 2): Fase 7.
- Templates e mensagens fora da janela: Fase 5.
- Mídia (baixar e exibir imagem/áudio): depois da v1, salvo pedido do Davi.
- Tabela de eventos crus do webhook (`whatsapp_webhook_events` do Mariana): não criada; o dedupe é o `wa_message_id` único + `singletonKey` do pg-boss, e os jobs com falha ficam no arquivo do pg-boss. Reavaliar no admin (Fase 9).
