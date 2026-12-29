# 00 — PROMPT MASTER ORQUESTRADOR — `sprint-pre-lancamento` (VAMO)

> **Fonte unica de verdade do sprint.** Se qualquer prompt especifico (`01`–`11`) divergir deste documento, PARE e pergunte ao operador.
> **Base auditada:** `/Users/diegoartur/Documents/Diego Artur/Codigos/VAMO` — branch `integracao/sprint-pre-lancamento` (criada a partir de `origin/main` @ `4429572`; verificar se o commit `2a62d48` de `fix/stripe-restricted-key` ja consta em `4429572` ou precisa cherry-pick).

---

## 1. Objetivo do Sprint

Fechar todas as pendencias tecnicas, financeiras, legais (LLC Florida / EUA) e de produto que separam o VAMO da aprovacao integral para pagamentos reais e lancamento nos EUA (Web + Google Play).
- **Criterios mensuraveis de aceite:** zero falhas altas/medias abertas da revisao de 07/11 (`R-06`, `R-09`, `R-10`, `R-11`, `R-12`), `tsc --noEmit` verde nos 3 workspaces (`backend`, `site`, `mobile`), suites automatizadas + runner PostgreSQL 17 descartavel aprovados, zero placeholders `[...]` em `packages/shared/legal/index.ts`, `zod` v4 no backend sem alertas altos no `npm audit --omit=dev`, e **aceite visual real por capturas** nas telas alteradas (`mobile` e `site`).

---

## 2. Nuances e Regras do Orquestrador

1. **Isolamento estrito entre ferramentas:** nenhuma IA abre, invoca ou controla outra IA. Apenas `Claude Code Desktop (Sonnet)` e `Codex Desktop (GPT-6.1 Terra - esforco Baixo)` podem automatizar o Chrome quando solicitado, parando em login/CAPTCHA.
2. **Economia de contexto:** nunca ler arquivos gigantes inteiros sem necessidade — buscar por nome de funcao/rota e abrir apenas os trechos necessarios. Rodar apenas os testes do arquivo/modulo afetado durante a implementacao e a suite completa **1 unica vez** ao final. Ignorar pastas de backup externas e rotas legadas de agencias nao montadas.
3. **Regras de Git:**
   - **Nunca** rodar `git add .` ou `git add -A` (adicionar arquivos nominalmente).
   - Cada frente trabalha em **branch propria** criada a partir de `integracao/sprint-pre-lancamento` (baseada em `origin/main` @ `4429572`).
   - Convergencia futura apenas na branch `integracao/sprint-pre-lancamento` (separada da `main`).
   - **Zero merge na `main`, zero push destrutivo e zero deploy/publicacao** sem OK explicito do Diego.
4. **Regras inviolaveis do VAMO (`CLAUDE.md`):**
   - Stack intocavel (Express + Prisma + PostgreSQL + Expo + Next.js).
   - **NUNCA** rodar `prisma migrate dev`, `prisma migrate reset` ou `seed`. Migrations **sempre** offline via `prisma migrate diff --from-schema-datamodel ... --to-schema-datamodel ... --script`.
   - **NUNCA** conectar testes ao Supabase de producao; usar sempre `--import ./src/test/setup.ts` e `touch .claude/skip-boot` em sessoes locais do Claude Code.
   - Moeda-base sempre via `packages/shared/itinerary/market.ts` (`USD`) e comissao via `packages/shared/itinerary/commission.ts` (`20%`/`80%`). UI sempre em `en-US`. Build Android sempre local (`scripts/android-build.sh`), nunca EAS sem autorizacao.
5. **Claude Code — cache de sessao:** no plano Pro o chat abre em `Opus` por padrao. **Nunca alternar `Opus ↔ Sonnet` na mesma conversa** (abrir conversa nova ao mudar de modelo).

---

## 3. Tabela Atualizada de Motores de Referencia

| Plataforma | Motor / Esforco Usado no Sprint | Para que Serve | Proibido / Cuidados de Cota | Contingencia 1 / Contingencia 2 |
| :--- | :--- | :--- | :--- | :--- |
| **Grok Build** | **`Grok High`** (Agente: `Bot`) | Engenharia multi-arquivo, backend, mobile, migrations offline e testes. | Proibido tocar em arquivo de outra branch paralela. | `Claude Code (Sonnet)` / `Antigravity (Gemini Carbon High)` |
| **Qoder** | **`Qwen4-Max`** (`0.4×`) / **`Qwen3.8-Flash`** (`0.1×`) | `Qwen4-Max`: TS, CI, QA e ajustes cirurgicos.<br>`Qwen3.8-Flash`: ajustes mecanicos curtos. | **PROIBIDO `Sonus` (`8.0×`) e `Cantus` (`4.0×`)**. Nao empilhar a fila toda aqui. | `Grok Build (Grok High)` / `Antigravity (Gemini Helium)` |
| **Claude Code** | **`Opus`** / **`Sonnet`** | `Opus`: revisao contratual/legal EUA e auditoria critica de diffs.<br>`Sonnet`: testes/capturas Chrome. | Nao alternar `Opus ↔ Sonnet` na mesma sessao. Trocar para `Sonnet` em builds/Chrome. | `Codex (GPT-6.2 Sol - esforco Medio)` / `Antigravity (Gemini Carbon High)` |
| **Codex** | **`GPT-6.2 Sol (esforco Medio)`** / **`GPT-6.1 Terra (esforco Baixo)`** / **`GPT-6 Luna`** | `GPT-6.2 Sol`: engenharia/traducao estruturada `apps/site`.<br>`GPT-6.1 Terra`: escrita estruturada do runbook QA/Go-Live. | Nunca chamar "Codex" de motor. **Proibido `GPT-6.3 Astra`** em traducao, docs ou leitura rotineira. | `Claude Code (Sonnet)` / `Grok Build (Grok High)` |
| **Antigravity** | **`Orchestrator (Neon)`** / **`Gemini Carbon (High)`** | Gestao do sprint, auditoria de relatorios, integracao e painel Go/No-Go. | Nao rodar tarefas bracais repetitivas em `Neon (High/XHigh)`. | `Claude Code (Sonnet)` / `Codex (GPT-6.2 Sol - esforco Medio)` |

---

## 4. Lista de Tasks / Pendencias por Prioridade e Esforco

*(Ja filtrados como concluidos no codigo: `R-01..R-05`, `R-07` logout, `R-08`, `R-13`, Stripe LIVE, comissao 20/80, repasse 7d, build Android local.)*

| ID | Pendencia / Task | Prioridade | Esforco | Tipo | Dono |
| :--- | :--- | :---: | :---: | :---: | :---: |
| T-01 | Fechar corrida login x reset (`R-06`) e fail-closed de demo em banco remoto (`R-12`) + testes `rk_` | P0 | M | Codigo/Seguranca | Prompt 01 |
| T-02 | Indices unicos offline em `faq_answers(questionId)` e `reviews(travelerId, itineraryId)` + limpeza avatar/capa no `delete-account` + refresh no site | P0 | M | Codigo/DB | Prompt 01 |
| T-03 | Fechar `R-09` (`refund.updated`/`refund.failed` + falha imediata) e alerta admin `needs_attention` | P0 | M | Codigo/Financeiro | Prompt 02 |
| T-04 | Fechar `R-11` (`paidCurrency` e estados liquidos conciliados em snapshot, `my-trips`, `creators` e `admin`) | P0 | M | Codigo/Financeiro | Prompt 02 |
| T-05 | Fechar `R-10` (orcamento de bytes em voo 512 MB), limpeza de `private_documents` orfaos e assercao `multer >= 2.5.0` | P0 | M | Codigo/Infra | Prompt 03 |
| T-06 | Corrigir `TS2322` em `VamoButton.tsx`, `tsc --noEmit` dos 3 apps + shared no CI, `"Clear filters"` e `SUPPORT_EMAIL` | P0 | P | Codigo/CI | Prompt 04 |
| T-07 | Remover placeholders `[...]` da LLC (Wyoming, sede na Florida) em `legal/index.ts`, revisar 4 termos EUA + `how-you-get-paid` e dossie advogado/contador | P0 | M | Legal/Copy | Prompt 05 |
| T-08 | Traduzir admin e dashboards de `apps/site` para `en-US` + garantir 4 links legais no rodape publico | P1 | M | Visual/UI | Prompt 06 |
| T-09 | Migrar `zod` 3 → 4 no backend/shared e triar `decode-uri-component` / Expo SDK | P1 | M | Codigo/Deps | Prompt 07 |
| T-10 | Central de notificacoes no app, resposta publica do criador em avaliacoes, trava de modulos vazios e re-aceite `LEGAL_VERSION` | P1 | G | Codigo/Visual | Prompt 08 |
| T-11 | Reauditoria independente completa + runner PostgreSQL 17 descartavel + inspecao visual real | P0 | G | QA/Seguranca | Prompt 09 |
| T-12 | Runbook executavel de QA ponta a ponta, variaveis de producao, Google Play e monitoramento 48h | P0 | M | QA/Build | Prompt 10 |
| T-13 | Auditoria cruzada dos 10 relatorios, atualizacao de `LANCAMENTO-TASKS.md` e painel Go / No-Go + acoes manuais do Diego | P0 | P | Gestao | Prompt 11 |

---

## 5. Matriz de Branches e Propriedade Exclusiva de Arquivos (Intersecao Zero na Onda 1)

Todas as branches da Onda 1 saem de `integracao/sprint-pre-lancamento` (`origin/main` @ `4429572`) e convergem de volta em `integracao/sprint-pre-lancamento`:

- **Prompt 01 (`grok/sprint1-01-auth-config`):** `apps/backend/src/routes/traveler-auth.ts`, `apps/backend/src/lib/sessions.ts`, `apps/backend/src/lib/config.ts`, `apps/backend/prisma/schema.prisma`, `apps/backend/prisma/migrations/<ts>_unique_faq_answers_and_reviews/migration.sql`, `apps/site/src/lib/auth.ts`, `apps/backend/src/security/phase1-auth.test.ts`, `apps/backend/src/security/config.test.ts`, `apps/backend/src/security/phase4-account.test.ts`.
- **Prompt 02 (`grok/sprint1-02-money-refunds`):** `apps/backend/src/routes/payments.ts`, `apps/backend/src/lib/paymentEvents.ts`, `apps/backend/src/lib/money.ts`, `apps/backend/src/lib/mailer.ts`, `apps/backend/src/routes/itineraries.ts`, `apps/backend/src/routes/my-trips.ts`, `apps/backend/src/routes/creators.ts`, `apps/backend/src/routes/admin.ts`, `apps/backend/src/security/phase3-money.test.ts`, `apps/backend/src/security/phase5-money.test.ts`, `apps/backend/src/routes/payments.refund.test.ts`, `apps/backend/src/lib/mailer.test.ts`.
- **Prompt 03 (`grok/sprint1-03-uploads-docs`):** `apps/backend/src/lib/uploadGuard.ts`, `apps/backend/src/routes/uploads.ts`, `apps/backend/src/routes/private-docs.ts`, `apps/backend/src/routes/traveler-trip-center.ts`, `apps/backend/src/lib/storage.ts`, `apps/backend/scripts/cleanup-orphan-private-docs.ts`, `apps/backend/src/security/phase2-private-docs.test.ts`, `apps/backend/src/security/phase4-uploads.test.ts`.
- **Prompt 04 (`qoder/sprint1-04-ts-ci-mobile`):** `apps/mobile/src/components/common/VamoButton.tsx`, `.github/workflows/tests.yml`, `apps/mobile/app/(tabs)/itineraries.tsx`, `apps/mobile/app/help/contact-support.tsx`.
- **Prompt 05 (`claude/sprint1-05-legal-us-llc`):** `packages/shared/legal/index.ts`, `apps/mobile/app/how-you-get-paid.tsx`, `apps/mobile/app/help/index.tsx`, `docs/DOSSIE-ADVOGADO-CONTADOR-EUA.md`.
- **Prompt 06 (`codex/sprint1-06-site-en-us`):** `apps/site/src/app/admin/**`, `apps/site/src/app/dashboard/**`, `apps/site/src/app/perfil/**`, `apps/site/src/components/**` e paginas de rodape/termos em `apps/site/src/app/**` *(proibido tocar em `apps/site/src/lib/auth.ts`)*.

---

## 6. Tabela Viva de Status dos Prompts

| Prompt | Tarefa | Prio/Esf | Plataforma + Motor (Esforco) | Branch | Contingencia | Dependencia | Status | Relatorio |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| `01` | R-06, R-12, testes `rk_`, indices unicos, delete-account e refresh site | P0 / M | Grok Build — `Grok High` | `grok/sprint1-01-auth-config` | `Claude Code (Sonnet)` / `Antigravity (Gemini Carbon High)` | Nenhuma | Integrada (`bcb2c01`) | `relatorios/RELATORIO-01.md` |
| `02` | R-09, R-11 e alerta admin `needs_attention` | P0 / M | Grok Build — `Grok High` | `grok/sprint1-02-money-refunds` | `Claude Code (Opus)` / `Antigravity (Gemini Carbon High)` | Nenhuma | Integrada (`e8491cd`) | `relatorios/RELATORIO-02.md` |
| `03` | R-10 (bytes em voo 512 MB), orfaos `private_documents` e semver Multer | P0 / M | Grok Build — `Grok High` | `grok/sprint1-03-uploads-docs` | `Claude Code (Sonnet)` / `Antigravity (Gemini Carbon High)` | Nenhuma | Integrada (`1d87bb3`) | `relatorios/RELATORIO-03.md` |
| `04` | TS `VamoButton`, CI 3 workspaces + shared, `"Clear filters"` e `SUPPORT_EMAIL` | P0 / P | Qoder — `Qwen4-Max` *(rodado em `Qwen3.8-Flash`)* | `qoder/sprint1-04-ts-ci-mobile` | `Qoder (Qwen3.8-Flash)` / `Grok Build (Grok High)` | Nenhuma | Integrada (`01152fb`) | `relatorios/RELATORIO-04.md` |
| `05` | Dados LLC Wyoming (sede Florida), 4 termos EUA, `how-you-get-paid` e dossie advogado/contador | P0 / M | Claude Code — `Opus` | `claude/sprint1-05-legal-us-llc` | `Codex (GPT-6.2 Sol - esforco Medio)` / `Antigravity (Gemini Carbon High)` | Nenhuma | Integrada (`994ba7e`) | `relatorios/RELATORIO-05.md` |
| `06` | Traducao `en-US` de `apps/site` (admin/dashboards) + links legais rodape | P1 / M | Codex — `GPT-6.2 Sol (esforco Medio)` | `codex/sprint1-06-site-en-us` | `Codex (GPT-6 Luna)` / `Grok Build (Grok High)` | Nenhuma | Integrada (`21867b0`) | `relatorios/RELATORIO-06.md` |
| `07` | Validacao de dados: migrar `zod` 3 → 4 e triar deps Expo / `decode-uri-component` / Next.js | P1 / M | Grok Build — `Grok High` | `grok/sprint1-07-zod4-deps` | `Claude Code (Sonnet)` / `Codex (GPT-6.2 Sol - esforco Medio)` | `[APOS 01-03]` | Integrada (`a4ff1ed`, PR #64) | `relatorios/RELATORIO-07.md` |
| `07B` | Seguranca do Next.js: `apps/site` de 16.4.3 para 16.5.3 | P0 / P | Grok Build — `Grok High` | `grok/sprint1-07b-next-seguranca` (base `6bd69ad`) | `Claude Code (Sonnet)` | `[APOS 07]` | Integrada (`17ba51c`, PR #65) | `relatorios/RELATORIO-07B.md` |
| `08` | Central notificacoes, resposta criador, trava aprovacao e re-aceite legal (`2026-12-26`) | P1 / G | Grok Build — `Grok High` | `cursor/sprint1-08-notificacoes-94ac` | `Claude Code (Sonnet)` / `Codex (GPT-6.2 Sol - esforco Medio)` | `[APOS 01-05]` + `07` | Integrada (`17ba51c`, PR #66) | `relatorios/RELATORIO-08.md` |
| `09` | Reauditoria independente + PostgreSQL 17 descartavel + inspecao visual | P0 / G | Claude Code — `Opus` (+ sessao `Sonnet` p/ capturas) | `claude/sprint1-09-reaudit` | `Codex (GPT-6.3 Astra)` / `Antigravity (Gemini Neon High)` | `[APOS 01-08]` | Integrada (`17ba51c`) | `relatorios/RELATORIO-09.md` |
| `10` | Runbook executavel de QA ponta a ponta e Go-Live producao | P0 / M | Codex — `GPT-6.1 Terra (esforco Baixo)` | `codex/sprint1-10-runbook-golive` | `Codex (GPT-6.2 Sol - esforco Medio)` / `Claude Code (Sonnet)` | `[APOS 09]` | **Liberado** | `relatorios/RELATORIO-10.md` |
| `11` | Auditoria final dos relatorios, atualizacao de tasks e painel Go / No-Go | P0 / P | Antigravity — `Orchestrator (Neon)` | `integracao/sprint-pre-lancamento` | `Claude Code (Sonnet)` / `Codex (GPT-6.2 Sol - esforco Medio)` | `[APOS TODOS ANTERIORES]` | Travado | `relatorios/RELATORIO-11.md` |

---

## 7. Registro de Cota / Disponibilidade e Pendencias Manuais do Operador

- **Cota atual das plataformas (2026-12-27):** Grok Build: Normal · Claude Code: Normal · Codex: Normal · Qoder: `Qwen3.8-Flash` usado no Prompt 04 (`Qwen4-Max` indisponivel na sessao) · Antigravity: Normal.
- **Integracao Onda 1 (`01` a `06`):** todas as 6 branches auditadas (intersecao zero respeitada, regras do `CLAUDE.md` cumpridas) e integradas em `integracao/sprint-pre-lancamento`. Validacao pos-merge: `tsc --noEmit` verde nos 3 workspaces (`backend`, `site`, `mobile`), `packages/shared` 55/55, `apps/backend` 201/201 (`src/test/setup.ts`), `apps/mobile` 233/233.
- **Achados cruzados da Onda 1 (para Onda 2 e Prompt 11):**
  - `SUPPORT_EMAIL` definido pelo Diego como **`contact@vamotrips.com`** (fonte única em `packages/shared/legal/index.ts`). Não expor o e-mail interno anterior em docs públicos ou Play Store.
  - `RELATORIO-05`: **Araujos Business LLC** e formada em **Wyoming** com sede em Doral, **Florida** (`LEGAL_VERSION = "2026-12-26"` — usar no Prompt 08). Pendencias de codigo fora do escopo de 05 (onboarding Stripe Connect sem pais para Creators fora dos EUA, nome completo publico em reviews/perguntas, registro de primeira abertura do roteiro para regra de 7 dias, desconto de estorno em ganhos futuros) → triar no Prompt 11 / rodada de revisao.
  - `RELATORIO-06`: Next.js `16.4.3` reportou aviso de vulnerabilidade conhecida durante o `build:site` → incluir na triagem de dependencias do Prompt 07 / Prompt 11.
  - `scan-portuguese.py` (`RELATORIO-04`) achou strings reais em PT fora do escopo do Prompt 04 (`fileCategories.ts`, `AddChecklistItemModal.tsx`, `ChecklistTab.tsx`, `packages/shared/itinerary/constants.ts`) → triar no **Prompt 11**.
- **Integracao do `07` (validacao de dados, 2026-12-27):** auditado, devolvido uma vez (no Zod 4, `.partial()` preenchia os campos com `.default()` ausentes em `UpdatePackageSchema` e `UpdateItinerarySchema`), corrigido em `0d259e3` e aprovado. Backend 210/210. Codigo novo com Zod: usar `error` em vez de `errorMap`, `z.flattenError()` em vez de `.flatten()`, e nunca `.partial()` sobre schema com `.default()`.
- **Integracao de `07B` (seguranca do Next.js), `08` (notificacoes e aceite dos termos) e `09` (nova auditoria), 2026-12-29:** integrados juntos em `17ba51c`, com o ok do Diego. Testes 521/521, builds e provas em PostgreSQL 17 verdes. Parecer em `docs/VERIFICACAO-SEGURANCA-PRE-LANCAMENTO.md`.
- **Para a publicacao:** checar duplicadas em `reviews`, `faq_answers` e `review_responses` no dia; subir o backend antes do app; conferir RLS de `currency_rates` depois do deploy.
- **Regra de destravamento:** `10` (roteiro de testes e lancamento) esta **liberado**; `11` (fechamento) segue **travado** ate o `10`.
- **Acoes exclusivas do Diego (fora dos prompts de IA):** Render `Health Check Path = /health` + `TRUST_PROXY_HOPS=2`; Supabase Pro + teste de backup; 2FA nas 6 contas; tornar repo `diegoartursc/VAMO` privado; adicionar `refund.updated` e `refund.failed` no webhook Stripe LIVE; dominio proprio + Resend; validacao final com advogado e contador EUA; ~15 roteiros em ingles + piloto com 3–5 americanos; conta Organizacao Google Play (D-U-N-S / External Offers) + teste em Android fisico; DSN do Sentry.
