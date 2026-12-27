# RELATORIO-02 — R-09, R-11 e alerta admin `needs_attention`

- **Prompt:** `02 - Grok Build (Grok High) - Fechar R-09 R-11 e alerta needs-attention.md`
- **Branch:** `grok/sprint1-02-money-refunds`
- **Base:** `origin/integracao/sprint-pre-lancamento` @ `01c07e4`
- **Data:** 2026-12-26
- **Merge na `main`:** não
- **Publicação / deploy:** não

## Commit

- Código: `1870d306f74dae7f504bf4ffd9db5f6ad3ecdd66` — `Fecha R-09, R-11 e o alerta admin needs_attention`
- Este relatório foi gravado no mesmo conjunto de arquivos; o hash acima é o commit do código + relatório inicial. Arquivos adicionados nominalmente (sem `git add .`).

## Arquivos alterados

Permitidos pelo prompt 02, mais este relatório (entrega obrigatória):

- `apps/backend/src/routes/payments.ts`
- `apps/backend/src/lib/paymentEvents.ts`
- `apps/backend/src/lib/money.ts`
- `apps/backend/src/lib/mailer.ts`
- `apps/backend/src/routes/itineraries.ts` (somente `GET /:id/purchased`: moeda e valor pagos)
- `apps/backend/src/routes/my-trips.ts`
- `apps/backend/src/routes/creators.ts`
- `apps/backend/src/routes/admin.ts` (somente `GET /sales`)
- `apps/backend/src/security/phase3-money.test.ts`
- `apps/backend/src/security/phase5-money.test.ts`
- `apps/backend/src/routes/payments.refund.test.ts`
- `apps/backend/src/lib/mailer.test.ts`
- `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-02.md`

## O que foi fechado

### R-09 — falha imediata ou posterior de refund

- `refundPaymentIntentIfNeeded` deixa de tratar `status === 'failed'` ou `'canceled'` como `refunded: true`. Refund `pending` / `requires_action` continua iniciação válida: não cria outro refund e não pede retry só por estar pendente.
- Refund `failed`/`canceled` anterior não entra no valor comprometido. A chave de idempotência ganha o sufixo `-fN` para não repetir o objeto falho.
- Falha definitiva no estorno automático (duplicata, roteiro indisponível, recompra com repasse) alerta o admin e **não** dispara retry contínuo do webhook. Falha transitória (exceção de rede) continua 500 para a Stripe reenviar.
- `applyPostSaleEvent` trata `refund.updated` e `refund.failed`. Consulta o valor ao vivo na Stripe; se o dinheiro não voltou, o acesso permanece ou é restaurado. `failed` / `canceled` / `requires_action` marcam `needs_attention`.
- Garantias R-01 a R-04 preservadas: `charge.refunded` continua com valor acumulado que só cresce, salvo depois de um `refund_failed:` gravado, quando o valor ao vivo da Stripe manda.

### R-11 — moeda e estado histórico conciliado

- `GET /api/itineraries/:id/purchased` e `GET /api/my-trips` usam `paidCurrency` e `paidAmountCents` congelados, com fallback para `purchaseData.payment`, snapshot/roteiro e `BASE_CURRENCY`.
- `GET /api/admin/sales` expõe moeda paga, `paymentStatus` atual, `refundedCents`, `disputeStatus`, `disputeLostCents`, `payoutReversedCents`, bruto (`gross`) e líquido conciliado (`net` = pago − estornos − disputa perdida).
- `summarizeEarnings` soma só a moeda-base (`BASE_CURRENCY` de `packages/shared/itinerary/market.ts`). `summarizeEarningsByCurrency` devolve `totalsByCurrency`. `GET /api/creators/me/earnings` inclui `totalsByCurrency` e não rotula soma mista como USD.

### Alerta admin `needs_attention`

- Novo e-mail `sendPaymentNeedsAttentionEmail` em `en-US`, HTML escapado, nunca lança.
- Disparo em `paymentEvents.ts` quando a reversão de repasse falha ou o refund cai em falha definitiva / `needs_attention`.
- Um e-mail por transição: reversão só na primeira ida a `needs_attention`; refund só se a chave `refund_failed:<id>:<status>` ainda não estava gravada.

## Eventos Stripe novos para cadastrar no painel

No webhook LIVE (e no de teste), acrescentar:

- `refund.updated`
- `refund.failed`

Os eventos já usados (`charge.refunded`, `charge.dispute.*`, `transfer.reversed`, checkout) permanecem.

## Testes

Durante o trabalho:

```
cd apps/backend && npx tsx --import ./src/test/setup.ts --test \
  src/routes/payments.refund.test.ts \
  src/security/phase3-money.test.ts \
  src/security/phase5-money.test.ts \
  src/lib/mailer.test.ts
```

Resultado: **47 pass, 0 fail**.

No final, uma vez:

```
cd apps/backend && npx tsc --noEmit
cd apps/backend && npx tsx --import ./src/test/setup.ts --test $(find src -name '*.test.ts')
```

- `tsc --noEmit`: ok
- Suite completa do backend: **187 pass, 0 fail** na entrega inicial; **189 pass, 0 fail** depois do ajuste de revisão (abaixo).

## Pendências

- Cadastrar `refund.updated` e `refund.failed` no webhook Stripe (ação manual do Diego).
- O painel admin (`apps/site`) ainda não foi alterado neste prompt: os campos novos de `/api/admin/sales` (`gross`, `refundedCents`, `disputeStatus`, `payoutReversedCents`, `totalsByCurrency` nos ganhos) só aparecem na UI quando o site passar a lê-los.
- `GET /api/itineraries/dashboard` continua chamando `summarizeEarnings`; com a mudança em `money.ts`, esse resumo passa a contar só a moeda-base. Totais por moeda estão em `/api/creators/me/earnings`.
- Sem migration: o estado de falha de refund reusa `payoutStatus` / `payoutLastError`.
- Sem merge na `main` e sem publicação, conforme o prompt.

## Ajuste após revisão do PR #61

- `refund.failed` / `canceled` só altera `refundedCents` com `amount_refunded` ao vivo da Stripe. Sem consulta, o webhook falha e a Stripe reenvia. Não há mais fallback que subtrai `refund.amount`.
- `requires_action` alerta e marca `needs_attention`, sem reduzir estorno já confirmado nem devolver acesso.
- Marcador `refund_failed:` é preservado quando a reversão de repasse grava `payoutLastError`.
- `GET /api/admin/sales` mantém `net` como valor do roteirista (o painel soma "A repassar") e expõe `netCollected` para o líquido conciliado.
- Dashboard e ganhos passam a ler `paidCurrency` / moeda gravada em `purchaseData.payment`.
