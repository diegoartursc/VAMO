# RELATORIO-08 — Central de notificações, resposta do criador, trava de aprovação e re-aceite legal

- **Prompt:** `08 - [APOS 01-05] Grok Build (Grok High) - Central notificacoes resposta criador e trava aprovacao.md`
- **Motor:** Grok Build (`Grok High` pedido; esta sessão rodou em Grok 4.7)
- **Branch:** `cursor/sprint1-08-notificacoes-94ac` (a política desta sessão Cloud exige o prefixo `cursor/` e o sufixo `-94ac`; o prompt pedia `grok/sprint1-08-notifications-reviews-gates`)
- **Base:** `origin/integracao/sprint-pre-lancamento` @ `2855e6f147dc7d41862b8cad9f2f24bc393cdd6c` (confirmado após `git fetch origin --prune`; o HEAD remoto **é** `2855e6f`)
- **Commit:** `68533cb08b77faa5f03a366dcdeb3d874da225a1` (`feat(sprint): add notification center, creator review replies, approval gate and terms re-accept`)
- **Correções pós-review:** badge da Home ao voltar do centro de notificações; `confirm()`/`notify()` acima da barreira de termos; paginação sem duplicar itens
- **Merge na `main`:** não
- **Publicação / deploy:** não
- **Migration aplicada em banco real:** não
- **`package.json` / `package-lock.json`:** intactos (ficam com o 07B)

## Trava de dependência

Confirmado no disco, na base `2855e6f`:

- `relatorios/RELATORIO-01.md` … `RELATORIO-05.md` presentes e marcados como concluídos
- Commits de integração de 01–05 já ancestrais da base (`bcb2c01`, `e8491cd`, `1d87bb3`, `01152fb`, `994ba7e`)
- `LEGAL_VERSION` vigente: **`2026-12-26`** (`RELATORIO-05` + `packages/shared/legal/index.ts`)
- Prompt 07 já integrado; código Zod novo usa `error` e `z.flattenError()`, sem `.partial()` sobre schema com `.default()`

## O que foi feito

### Central de notificações
- `GET /api/notifications` paginado (`page`, `limit` até 50), sempre filtrado pelo `travelerId` da sessão; devolve `unreadCount`.
- `PATCH /api/notifications/:id/read` (404 se a linha não for da conta) e `PATCH /api/notifications/read-all`.
- Sininho da Home abre `/notifications`, com badge de não lidas. O badge é buscado de novo quando a Home volta ao foco.
- Tela em en-US: lista, marcar uma / todas, vazio honesto, pedido de login.

### Resposta pública do criador
- `POST /api/reviews/:id/response`: só o criador dono do roteiro; uma resposta por avaliação (409 na segunda).
- E-mail ao viajante depois de gravar (`sendReviewResponseEmail`, HTML escapado). Segunda tentativa não reenvia.
- UI em `creator-reviews.tsx` (caixa de resposta) e `PremiumReviewsSection.tsx` (resposta pública no card).
- Migration aditiva: índice único em `review_responses(reviewId)`.

### Trava de aprovação
- `POST /api/admin/itineraries/:id/approve` recusa com **422** se algum módulo ativo estiver vazio (ex.: 15 dias em branco).
- Helper compartilhado: `packages/shared/itinerary/emptyActiveModules.ts`.

### Re-aceite de `LEGAL_VERSION`
- Login, cadastro e `/me` expõem `termsVersion`.
- `POST /api/auth/traveler/accept-terms` grava `LEGAL_VERSION` atual.
- Barreira no layout, dentro do `VamoConfirmHost` (cobre o checkout): `Modal` com `VamoButton`, links legais e `confirm()`/`notify()`. Sem `Alert.alert`. A confirmação de sair e o aviso de erro desenham dentro do próprio Modal da barreira, para funcionarem no iOS, onde um segundo Modal irmão não sobe por cima do que já está aberto. A Home fecha busca e assistente quando a barreira aparece.

### Correção dos avisos no iPhone (29/12/2026, Claude Code)

- **Defeito:** no iOS, um segundo `Modal` não abre com outro aberto ou ainda fechando. `confirm()`/`notify()` podiam não aparecer e a fila travava (`AddFileModal`, denúncia em `PremiumReviewsSection`).
- **Correção:** em `VamoConfirmHost.tsx`, no iOS o diálogo raiz usa o `FullWindowOverlay` do `react-native-screens` (já instalado, 4.16.0), que entra direto na janela e fica acima de qualquer `Modal`. O teclado é fechado antes, para não cobrir os botões. Android e web continuam com o `Modal` anterior. A barreira de termos continua desenhando o diálogo dentro dela.
- **Por que não o caminho sugerido** (aninhar em cada tela): uma mudança só, na raiz, cobre todas as chamadas atuais e futuras, sem dois hospedeiros concorrentes.
- **Teste:** `vamoConfirmHost.contract.test.ts` trava a estrutura do código. **Não testado em iOS real nem em simulador.**

## Migration gerada (offline, não aplicada)

```bash
cd apps/backend
npx prisma migrate diff \
  --from-schema-datamodel /tmp/schema.prisma.old \
  --to-schema-datamodel prisma/schema.prisma \
  --script
```

Arquivo: `apps/backend/prisma/migrations/20261227170000_review_response_unique_and_notification_indexes/migration.sql`

Não rodei `prisma migrate dev`, `reset`, `seed` nem `migrate deploy`. Nada foi aplicado no Supabase nem em outro banco real.

### Query read-only antes do deploy

Se esta consulta devolver linha, **não** aplicar o índice único até limpar duplicatas:

```sql
SELECT "reviewId", COUNT(*) AS total
FROM review_responses
GROUP BY "reviewId"
HAVING COUNT(*) > 1;
```

## Testes

Ambiente isolado (`--import ./src/test/setup.ts`). Sem acesso ao Supabase.

Desenvolvimento (arquivos afetados): **24/24**.

Suíte completa, 1 vez no final:

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` em `apps/backend` | 0 erros |
| `npx tsc --noEmit` em `apps/site` | 0 erros |
| `npx tsc --noEmit` em `apps/mobile` | 0 erros |
| `packages/shared` | 59/59 |
| `apps/backend` | 222/222 |
| `apps/mobile` | 233/233 |

## Capturas inspecionadas

Pasta: `orquestra-de-prompts/sprint-pre-lancamento/relatorios/capturas-08/`

Sessão na nuvem: UI real do Expo web (`localhost:8081`) com API mock local só para as capturas. Sem login em produção e sem gravar no banco real.

| Arquivo | Viewport | O que conferi |
|---|---|---|
| `01-home-bell-mobile.png` | 390 | Sininho no hero, sem badge deslogado |
| `02-notifications-signed-out-mobile.png` | 390 | Estado vazio honesto + Sign in |
| `03-home-bell-web.png` | 1280 | Sininho no desktop |
| `04-terms-reaccept-mobile.png` | 390 | Modal de re-aceite: contraste, texto inteiro, botões Vamo |
| `05-home-bell-badge-mobile.png` | 390 | Badge vermelho com 1 não lida |
| `06-notifications-list-mobile.png` | 390 | Lista, não lida destacada, Mark all as read |
| `07-creator-reply-mobile.png` | 390 | Reply publicly + resposta já publicada |
| `08-creator-reply-web.png` | 1280 | Mesmo fluxo no desktop |
| `09-notifications-list-web.png` | 1280 | Lista no desktop |
| `10-review-response-card-mobile.png` | 390 | Card público com Creator's response |
| `11-review-response-card-web.png` | 1280 | Mesmo card no desktop |
| `12-terms-reaccept-web.png` | 1280 | Modal de re-aceite no desktop |
| `13-terms-signout-confirm-mobile.png` | 390 | Confirmação “Sign out?” na frente da barreira |
| `14-terms-signout-confirm-web.png` | 1280 | Mesma confirmação no desktop |
| `15-home-badge-cleared-mobile.png` | 390 | Home sem badge depois de marcar tudo como lido |

Inspeção: contraste ok, textos sem corte, modal sem sobrepor os botões. O anel de foco preto que cortava “Terms of Use” foi removido e a captura refeita. Depois do review, a confirmação de sair aparece na frente da barreira, o Tab fica preso no diálogo, e o badge da Home some ao voltar da lista.

## Arquivos alterados

- `apps/backend/prisma/schema.prisma`
- `apps/backend/prisma/migrations/20261227170000_review_response_unique_and_notification_indexes/migration.sql` *(novo)*
- `apps/backend/src/app.ts`
- `apps/backend/src/routes/notifications.ts` *(novo)*
- `apps/backend/src/routes/reviews.ts`
- `apps/backend/src/routes/admin.ts`
- `apps/backend/src/routes/traveler-auth.ts`
- `apps/backend/src/lib/mailer.ts`
- `apps/backend/src/lib/mailer.test.ts`
- `apps/backend/src/routes/notifications.test.ts` *(novo)*
- `apps/backend/src/routes/reviews.response.test.ts` *(novo)*
- `apps/backend/src/routes/admin.approve.test.ts` *(novo)*
- `apps/backend/src/routes/traveler-auth.terms.test.ts` *(novo)*
- `packages/shared/itinerary/emptyActiveModules.ts` *(novo)*
- `packages/shared/itinerary/emptyActiveModules.test.ts` *(novo)*
- `packages/shared/itinerary/index.ts`
- `apps/mobile/app/(tabs)/index.tsx`
- `apps/mobile/app/notifications.tsx` *(novo)*
- `apps/mobile/app/creator-reviews.tsx`
- `apps/mobile/src/components/reviews/PremiumReviewsSection.tsx`
- `apps/mobile/src/components/legal/TermsReacceptGate.tsx` *(novo)*
- `apps/mobile/src/components/common/VamoConfirmHost.tsx`
- `apps/mobile/app/_layout.tsx`
- `apps/mobile/src/contexts/AuthContext.tsx`
- `apps/mobile/src/services/api.ts`
- `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-08.md` *(este arquivo)*
- `orquestra-de-prompts/sprint-pre-lancamento/relatorios/capturas-08/*`

## Pendências

- Aplicar a migration no deploy do Render (`prisma migrate deploy` no start), **depois** da query read-only acima.
- Contas antigas com `termsVersion` nulo ou diferente de `2026-12-26` verão a barreira no próximo acesso.
- Sem merge, sem publicar, sem alterar `package.json` / `package-lock.json`.
