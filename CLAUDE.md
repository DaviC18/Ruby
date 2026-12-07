# Ruby — regras para agentes

SaaS de atendimento e agendamento pelo WhatsApp para negócios locais e clínicas.
Produto e arquitetura: `docs/specs/2026-11-16-ruby-design.md`. Fases e status: `docs/plans/2026-11-16-ruby-roadmap.md`. Antes de implementar, leia o plano da fase em `docs/plans/`.

## Processo
- **Commits são do Davi.** Nunca rode `git add`, `git commit`, `git push`, nem crie ou troque branch. Termine cada task com as mudanças no working tree e a mensagem sugerida, e pare até o Davi confirmar.
- Trabalhe na branch atual, sem worktree.
- Planos rodam com `superpowers:subagent-driven-development` nas regras da spec, seção 9.4. Elas valem acima do texto da skill: subagente não commita, parar após cada task, revisão a partir do working tree, um implementador por vez.
- Não suba dev server em segundo plano (`npm run dev` é do Davi). Servidor que você subir para teste, derrube ao terminar, só pelo PID que você subiu.
- Antes de dizer que terminou, rode a sequência do CI (README, "Verificar").
- O hook `.claude/hooks/block-git-writes.mjs` bloqueia git de escrita (add, commit, stash, checkout, reset, troca de branch) para a sessão e para os subagentes.

## Subagentes
Ficam em `.claude/agents/`. A sessão principal é o controlador (spec 9.4): despacha pelo nome, com `model` explícito, e não implementa task. Use-os também fora dos planos, sempre que o trabalho couber num papel.

| Papel | Agente | Quando |
|---|---|---|
| Planejador | `ruby-planner` | Escrever ou dividir o plano de uma fase em `docs/plans/` |
| Arquiteto | `ruby-architect` | Decisão técnica que o plano não resolve, mudança entre pacotes (somente leitura) |
| Desenvolvedor | `ruby-implementer` | Uma task do plano por vez, com TDD; também o fix loop da revisão |
| Banco | `ruby-db` | Task que cria ou altera tabela, coluna, índice ou migração |
| Validador | `ruby-reviewer` | Depois de cada implementador e na revisão de fase (somente leitura) |
| Segurança | `ruby-security-reviewer` | Tasks `opus` (webhook, criptografia, idempotência, cobrança), auth e revisão de fase, em paralelo ao validador |
| Testador | `ruby-tester` | Lacunas de teste, E2E de fim de fase, verificação final do CI |
| Depurador | `ruby-debugger` | Bug ou teste falhando sem causa óbvia |

Fluxo por task: (`ruby-architect` se houver dúvida) → `ruby-implementer` ou `ruby-db` → `ruby-reviewer` (+ `ruby-security-reviewer` nas tasks `opus`) → fix loop até aprovar → `ruby-tester` quando o revisor apontar lacuna → portão do Davi.

## Código
- Interface em pt-BR; código, nomes e comentários em inglês.
- npm workspaces. Comando por pacote: `npm run <script> -w @ruby/<pacote>`.
- Drizzle **1.0.0-rc.5** exato em todos os workspaces. Relações só em `packages/db/src/schema/relations.ts` com `defineRelations()`.
- Multi-tenant: toda tabela de negócio tem `tenant_id` (cascade) e toda query de negócio recebe `tenantId`. Recurso de outro tenant responde 404, nunca 403.
- Zod em toda entrada; schemas compartilhados em `packages/shared`. Preços e limites de plano só em `PLANS`.
- Agenda por negócio: não existe tabela `professional`.
- WhatsApp só pela Cloud API oficial da Meta.
- Testes não saem para a rede (guarda em `apps/api/src/test/network-guard.ts`) e usam só o banco `ruby_test` (porta 5433).
- TypeScript: `apps/web` fica em `~5.9.3` (versão que o Next suporta); a raiz e os demais pacotes usam a 7. Alinhar quando o Next suportar a 7.
- `apps/web` usa Next 16: leia `apps/web/AGENTS.md` e a documentação em `node_modules/next/dist/docs/` antes de mexer no web.

## Landing (`/`)
- Conteúdo em `apps/web/lib/landing-content.ts`. A última task de cada fase marca como `available` só o que foi entregue e coberto por E2E (roadmap, "Regra da landing").
- Nada inventado: sem depoimentos, logos, números ou clientes.

## Skills
- Ficam em `.agents/skills` (`.claude/skills` aponta para lá). Registro em `skills-lock.json`.
- `impeccable` só no painel; `design-taste-frontend` só na landing.
