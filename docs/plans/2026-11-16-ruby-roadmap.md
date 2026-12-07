# Ruby — Roadmap de Planos

> Para agentes: a spec (`docs/specs/2026-11-16-ruby-design.md`) cobre vários subsistemas independentes. Cada fase abaixo vira **um plano próprio**, escrito com `superpowers:writing-plans` **somente quando a fase anterior estiver concluída e revisada**. Assim cada plano parte do código real, não de suposições.

## Regra de commits (vale para todas as fases)
- **Commits são feitos pelo Davi.** Nenhum agente roda `git add`, `git commit`, `git push` ou altera branches.
- Todo plano de fase traz esta regra em "Global Constraints", e o último step de cada task é **"Entregar sem commit"**, com a mensagem sugerida. O agente para e aguarda o Davi confirmar o commit antes da próxima task.
- **Fim de fase:** a última task de cada plano termina com a verificação completa, sem commit. O agente para, entrega o resumo da fase e as mensagens sugeridas, e aguarda o Davi commitar e revisar. Só depois o plano da fase seguinte é escrito.

## Execução com subagentes (vale da Fase 2 em diante) [decisão do Davi, 2026-12-07]
- Todo plano de fase é executado com `superpowers:subagent-driven-development`, com as adaptações da spec, seção 9.4: um implementador e um revisor por task, nenhum subagente commita, portão por task até o Davi commitar, pacote de revisão a partir do working tree, um implementador por vez, modelo explícito em cada despacho, sem worktree.
- Todo plano novo traz no cabeçalho a linha de execução com subagentes e, em "Global Constraints", a referência à seção 9.4.

| # | Plano | Entrega testável | Depende de | Status |
|---|---|---|---|---|
| 1 | `fase-1-fundacao-auth` | Monorepo, Postgres, API Fastify, Better Auth, tenants isolados, painel com login, onboarding, horários e serviços | — | **Concluída** (Tasks 1–11 ok; aguardando commit e revisão do Davi) |
| 2 | `fase-2-whatsapp` | Embedded Signup (coexistência), webhook assinado, fila pg-boss (`inbound.process`, `outbound.send`), contatos, conversas e histórico no painel, resposta manual dentro da janela de 24h; **landing page pública no `/`** (sem sessão vê a landing, com sessão vai para `/inicio`) | 1 | **Em execução** (`2026-12-04-ruby-fase-2-whatsapp.md`; Tasks 1–2 verificadas; da Task 3 em diante, execução com subagentes) |
| 3 | `fase-3-menu-guiado` | Editor de menu no painel com pré-visualização; máquina de estados por conversa (expiração 30 min); opções agendar/remarcar/atendente/resposta fixa; pausa do bot; echoes da coexistência | 2 | A escrever |
| 4 | `fase-4-agendamento` | Agenda interna do Ruby (tabela `appointment` como fonte da verdade, sem Google); disponibilidade = horários − agendamentos do Ruby − antecedência 2h; fluxo agendar/remarcar/cancelar ponta a ponta pelo WhatsApp; tela de Agendamentos | 3 | A escrever |
| 5 | `fase-5-automacoes` | Templates da Meta, confirmação imediata, lembrete, pós-atendimento, resumo do dia, avisos ao dono, idempotência e cancelamento/reagendamento de jobs. Sem dependência do Google (`{link_meet}` e confirmação de eventos criados no Calendar ficam para a Fase 6) | 4 | A escrever |
| 6 | `fase-6-google` | Conexão Google separada do login (Calendar + `drive.file`), tokens criptografados; free/busy somado à disponibilidade; espelhar agendamentos do Ruby como eventos (com Meet se online) e backfill dos futuros; sync incremental (watch + syncToken) importando eventos do dono como `appointment` origem `calendar`; confirmação "1 Confirmo / 2 Remarcar" para esses eventos; `{link_meet}` nas automações; planilha "Ruby — Agendamentos" | 5 | A escrever |
| 7 | `fase-7-planos-cobranca` | Contagem de atendimentos (janela 24h, ciclo mensal), avisos 80%/100%, bloqueio ao atingir limite, Stripe Checkout + Portal + webhooks, `BillingProvider` | 2 | A escrever |
| 8 | `fase-8-disparos` | Disparo para lista (planilha/tag), limite por plano, opt-out | 5, 6, 7 | A escrever |
| 9 | `fase-9-painel-admin` | Notificações, tela Clientes, admin interno (`platform_admin`), exclusão/exportação de dados (LGPD) | 7 | A escrever |
| 10 | `fase-10-lancamento` Polimento final da landing (GSAP, conteúdo de lançamento; revisar os textos no presente da prévia e os nomes de negócios de exemplo, decisão do Davi em 2026-12-07; regras de layout da Taste deixadas de fora na Fase 2); pedra rubi em 3D (three.js) no hero ou na chamada final, carregada depois da página, só no desktop, pausada fora da tela, imagem estática no celular e com movimento reduzido; animações GSAP restantes (painel, Para quem). Só GSAP para animação, sem Motion [decisões do Davi, 2026-12-07], polimento (Impeccable `/polish`, `/audit`), acessibilidade, E2E completos, deploy, checklist de verificação Meta/Google | todas | A escrever |
| — | Mobile | Framework a definir pelo Davi após o web | 10 | Futuro |
| — | IA | Texto livre substituindo o menu, plano superior | 10 | Futuro |

**Ordem (revisada em 2026-11-30) [decisão do Davi]:** primeiro a automação de mensagens funcionando de ponta a ponta só com WhatsApp e agenda interna (Fases 2 → 3 → 4 → 5). Os utilitários do Google (Calendar, Meet, Planilhas) entram só depois, na Fase 6. O login com Google (só identidade) continua na Fase 1.

A Fase 7 pode andar em paralelo com as Fases 3–6 depois da 2.

## Regra da landing (vale da Fase 2 em diante) [decisão do Davi, 2026-12-07]
- A landing page pública nasce na Fase 2 (Task 2) e acompanha o projeto: a **última task de cada fase** atualiza `apps/web/lib/landing-content.ts` com o que a fase entregou.
- Só vira `available` ("Disponível") o que está implementado e coberto por E2E; o resto fica "Em breve". Nada de depoimentos, logos, números ou clientes inventados.
- Preços e limites vêm sempre de `PLANS` (`packages/shared`). Planos pagos ficam "Em breve" até a Fase 7 ligar a cobrança.
- Todo plano de fase traz esse passo na task final ("Atualizar a landing").
- **Fase 4:** o Step "Atualizar a landing" inclui o vídeo curto da landing (15–30 s, sem som, loop): gravação real do cliente agendando pelo WhatsApp e o horário aparecendo no painel. MP4 H.264 + WebM, menos de 2 MB, `poster`, `preload="none"`, `muted playsinline`, botão de pausa. [decisão do Davi, 2026-12-07]

## O que vem do Mariana-Core em cada fase
Tabela completa na spec, seção 8.7. Resumo:
- **Fase 2:** `verify-webhook-signature`, `integrations/whatsapp/*`, `whatsapp-compliance`, logger/error-classification/retry, `constant-time`, guardas de teste; lógica de dedup do webhook e da outbox com idempotência.
- **Fase 3:** lógica de `active-conversation`, `session-rotation`, `inbound-message-batch`, `stale-tap-reply`.
- **Fase 4:** lógica de `services/calendar/*` (disponibilidade, oferta com botões, confirmar/cancelar, expiração), sem as chamadas ao Google Calendar.
- **Fase 6:** `google-calendar-errors`, `calendar-connection-health`, `signed-token`; lógica do OAuth (`auth-google.ts`), do `google-calendar-service` (evento + Meet) e da parte Calendar do `appointment-service` (compensação).
- **Fase IA (futuro):** referência `services/flow-v2/`.

Ao escrever o plano de cada fase, o agente lê os arquivos do Mariana listados e adapta para `tenant_id`, npm e Drizzle 1.0.

## Decisão da agenda
**Por negócio** [decisão do Davi, 2026-12-04]. Sem tabela `professional`. Ver spec, seção 13.

## Bloqueios externos (Davi)
- Meta: Business verificado + Tech Provider + app com Embedded Signup — necessário para testes reais da Fase 2 (até lá, número de teste da Meta).
- Google: tela de consentimento + verificação dos escopos sensíveis — necessário para a Fase 6 em produção e para o lançamento (até lá, usuários de teste).
- Stripe: conta Brasil — necessário para a Fase 7 (até lá, modo teste).
