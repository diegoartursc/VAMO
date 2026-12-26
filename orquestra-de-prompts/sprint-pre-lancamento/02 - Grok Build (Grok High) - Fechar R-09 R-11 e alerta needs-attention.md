# Prompt 02 — Fechar R-09, R-11 e alerta ativo needs_attention

## 1. Motor e Lembrete de Conferencia
- **Plataforma / Motor:** Grok Build — **`Grok High`**
- **Contingencia 1:** `Claude Code (Opus)` · **Contingencia 2:** `Antigravity (Gemini Carbon High)`
- **Conferencia do operador:** confirme o seletor em `Grok High` antes de executar. Se divergir do `00 - PROMPT MASTER ORQUESTRADOR.md`, pare e pergunte.

## 2. Branch Obrigatoria
- Base: `origin/integracao/sprint-pre-lancamento` (criada a partir de `origin/main` @ `4429572`) → criar/usar branch **`grok/sprint1-02-money-refunds`**.
- Rode `git branch --show-current` antes de qualquer edicao.

## 3. Arquivos Permitidos (Intersecao Zero)
Edite **exclusivamente** estes arquivos (proibido tocar em `lib/config.ts` ou qualquer arquivo fora desta lista):
- `apps/backend/src/routes/payments.ts`
- `apps/backend/src/lib/paymentEvents.ts`
- `apps/backend/src/lib/money.ts`
- `apps/backend/src/lib/mailer.ts`
- `apps/backend/src/routes/itineraries.ts` *(apenas moeda/valor historico no snapshot `/:id/purchased`)*
- `apps/backend/src/routes/my-trips.ts`
- `apps/backend/src/routes/creators.ts`
- `apps/backend/src/routes/admin.ts` *(apenas bloco de listagem/relatorio financeiro)*
- `apps/backend/src/security/phase3-money.test.ts`
- `apps/backend/src/security/phase5-money.test.ts`
- `apps/backend/src/routes/payments.refund.test.ts`
- `apps/backend/src/lib/mailer.test.ts`

## 4. O que Ler (Economia de Tokens)
- `orquestra-de-prompts/sprint-pre-lancamento/00 - PROMPT MASTER ORQUESTRADOR.md`
- `docs/VERIFICACAO-PLANO-SEGURANCA-2026-11-07.md` (apenas secoes `R-09` e `R-11`).
- `apps/backend/src/lib/paymentEvents.ts`, `apps/backend/src/lib/money.ts` e funcao `refundPaymentIntentIfNeeded` em `apps/backend/src/routes/payments.ts`.
- Nos arquivos grandes (`itineraries.ts`, `admin.ts`, `creators.ts`, `my-trips.ts`): buscar por `purchased`, `paidCurrency`, `summarizeEarnings` e rota `/sales`.

## 5. Passo a Passo + Travas de Aceite
1. **R-09 (falha imediata ou posterior de refund):** em `routes/payments.ts`, nao considerar `status === 'failed'` (ou `canceled`) como `refunded: true`. Em `lib/paymentEvents.ts` (`applyPostSaleEvent`), tratar `refund.updated` e `refund.failed` acompanhando falha/cancelamento/`requires_action` de forma idempotente, sem reverter acesso quando o dinheiro nao foi devolvido e sem provocar loop infinito de retry.
2. **R-11 (moeda e estado historico conciliado):**
   - `itineraries.ts` (`/:id/purchased`) e `my-trips.ts`: usar `paidCurrency` e `paidAmountCents` congelados na venda (com fallback seguro para vendas antigas).
   - `admin.ts`: expor moeda paga real e valores/estados liquidos conciliados (`refundedCents`, `disputeStatus`, `disputeLostCents`, `payoutReversedCents`), sem misturar venda bruta com receita liquida.
   - `money.ts` (`summarizeEarnings`) e `creators.ts`: segregar totais por moeda (`totalsByCurrency`) para nunca somar moedas diferentes sem conversao (importando `BASE_CURRENCY` de `packages/shared/itinerary/market.ts`).
3. **Alerta admin `needs_attention`:** adicionar e-mail de alerta em `en-US` no `mailer.ts` (escapando HTML, nunca lancando erro) e disparar em `paymentEvents.ts` quando reversao de repasse ou refund cair em falha definitiva/`needs_attention`, amarrado a transicao atomica de estado para nunca duplicar.
4. **Testes e Git:** preservar integralmente as garantias de `R-01` a `R-04`. Rodar apenas `payments.refund.test.ts`, `phase3-money.test.ts`, `phase5-money.test.ts` e `mailer.test.ts` com `--import ./src/test/setup.ts` durante o trabalho, e a suite completa do backend + `tsc --noEmit` 1 vez no final. Commitar nominalmente (nunca `git add .`), sem merge e sem publicar.

## 6. Entrega Obrigatoria em Disco + Protocolo de Handoff
- Commit na branch `grok/sprint1-02-money-refunds` + gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-02.md` (commit, arquivos, lista de novos eventos Stripe para cadastrar no painel, resultados de testes, pendencias).
- Se a cota acabar no meio: commitar progresso parcial e gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/checkpoint-grok-02.md`.
