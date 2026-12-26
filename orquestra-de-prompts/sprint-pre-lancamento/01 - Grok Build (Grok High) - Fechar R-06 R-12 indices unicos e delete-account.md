# Prompt 01 — Fechar R-06, R-12, testes rk_, indices unicos, delete-account e refresh no site

## 1. Motor e Lembrete de Conferencia
- **Plataforma / Motor:** Grok Build — **`Grok High`**
- **Contingencia 1:** `Claude Code (Sonnet)` · **Contingencia 2:** `Antigravity (Gemini Carbon High)`
- **Conferencia do operador:** confirme o seletor em `Grok High` antes de executar. Se este prompt divergir do `00 - PROMPT MASTER ORQUESTRADOR.md`, pare e pergunte.

## 2. Branch Obrigatoria
- Base: `origin/integracao/sprint-pre-lancamento` (criada a partir de `origin/main` @ `4429572`) → criar/usar branch **`grok/sprint1-01-auth-config`**. (Se `rk_` de `2a62d48` ainda nao estiver em `4429572`, aplicar em `lib/config.ts` junto com `R-12`.)
- Rode `git branch --show-current` antes de qualquer edicao.

## 3. Arquivos Permitidos (Intersecao Zero)
Edite **exclusivamente** estes arquivos (proibido tocar em qualquer outro):
- `apps/backend/src/routes/traveler-auth.ts`
- `apps/backend/src/lib/sessions.ts`
- `apps/backend/src/lib/config.ts`
- `apps/backend/prisma/schema.prisma`
- `apps/backend/prisma/migrations/<timestamp>_unique_faq_answers_and_reviews/migration.sql` *(novo, gerado offline)*
- `apps/site/src/lib/auth.ts`
- `apps/backend/src/security/phase1-auth.test.ts`
- `apps/backend/src/security/config.test.ts`
- `apps/backend/src/security/phase4-account.test.ts`

## 4. O que Ler (Economia de Tokens)
- `orquestra-de-prompts/sprint-pre-lancamento/00 - PROMPT MASTER ORQUESTRADOR.md`
- Em `traveler-auth.ts`: buscar apenas `router.post('/login'`, `reset-password` e `delete-account`.
- `apps/backend/src/lib/sessions.ts`, `apps/backend/src/lib/config.ts` e `apps/site/src/lib/auth.ts`.
- `docs/security/evidencias-2026-11-07/scripts/vamo-reaudit-20261106-auth-race.ts` (cenario exato de `R-06`).
- Em `schema.prisma`: apenas os models `Traveler`, `TravelerSession`, `FaqAnswer` e `Review`.

## 5. Passo a Passo + Travas de Aceite
1. **R-06 (corrida login concorrente x reset-password):** revalidar atomicamente a versao/timestamp da credencial (`passwordChangedAt` / hash atual) ao criar a sessao em `sessions.ts` / `traveler-auth.ts`, impedindo que um login que validou a senha antiga antes do reset emita sessao ativa apos o reset. Cobrir em `phase1-auth.test.ts`.
2. **R-12 + testes `rk_` em `lib/config.ts`:** tornar **fatal** (nao apenas warning) `ALLOW_DEMO_PURCHASES=true` (mesmo com `NODE_ENV=test`) quando `DATABASE_URL` apontar para host remoto (nao `localhost`/`127.0.0.1`), preservando o suporte a `rk_` do commit `2a62d48`. Cobrir R-12 e `rk_test_`/`rk_live_` em `config.test.ts`.
3. **Indices unicos offline:** adicionar unicidade em `faq_answers(questionId)` e `reviews(travelerId, itineraryId)` no `schema.prisma`. Gerar SQL **offline** via `prisma migrate diff --from-schema-datamodel ... --to-schema-datamodel ... --script` (**NUNCA** rodar `prisma migrate dev`/`reset`/`seed`) e rodar `npx prisma generate`. Documentar no relatorio a query SQL read-only para checar duplicatas antes do deploy.
4. **Delete-account residual:** em `POST /api/auth/traveler/delete-account`, remover tambem avatar e capa do viajante no storage (tratando ausencia/erro sem abortar a anonimizacao). Cobrir em `phase4-account.test.ts`.
5. **Refresh no site (`apps/site/src/lib/auth.ts`):** adicionar renovacao rotativa de sessao com single-flight (preservando `logout()` que ja revoga no servidor).
6. **Testes e Git:** rodar apenas `phase1-auth.test.ts`, `config.test.ts` e `phase4-account.test.ts` durante o desenvolvimento (sempre com `--import ./src/test/setup.ts`, zero acesso ao Supabase), depois 1 vez a suite completa do backend + `tsc --noEmit` em `apps/backend` e `apps/site`. Commitar arquivos nominalmente (nunca `git add .`), sem merge e sem push/deploy.

## 6. Entrega Obrigatoria em Disco + Protocolo de Handoff
- Commit na branch `grok/sprint1-01-auth-config` + gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-01.md` (hash do commit, arquivos alterados, query SQL read-only de duplicatas, comandos e resultados dos testes, pendencias).
- Se a cota acabar no meio: commitar estado parcial limpo e gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/checkpoint-grok-01.md`.
