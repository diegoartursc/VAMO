# Prompt 08 — [APOS 01-05] Central de notificacoes, resposta do criador, trava de aprovacao e re-aceite legal

## 1. Motor e Lembrete de Conferencia
- **Plataforma / Motor:** Grok Build — **`Grok High`**
- **Contingencia 1:** `Claude Code (Sonnet)` · **Contingencia 2:** `Codex (GPT-6.2 Sol - esforco Medio)`
- **Conferencia do operador:** confirme o seletor em `Grok High` antes de executar.

## 2. Branch Obrigatoria
- Base: `integracao/sprint-pre-lancamento` (ja contendo os merges de `01` a `05`) → criar/usar branch **`grok/sprint1-08-notifications-reviews-gates`**.
- Rode `git branch --show-current` antes de qualquer edicao.

## 3. Arquivos Permitidos (Intersecao Zero)
- Backend: `apps/backend/prisma/schema.prisma` + nova migration aditiva offline (se necessaria para resposta em `reviews`), `apps/backend/src/app.ts` (montar rota `/api/notifications`), `apps/backend/src/routes/notifications.ts` *(novo)*, `apps/backend/src/routes/reviews.ts`, `apps/backend/src/routes/admin.ts` (rota `/:id/approve`), `apps/backend/src/routes/traveler-auth.ts` (`/me` e `/accept-terms`), `apps/backend/src/lib/mailer.ts` e respectivos arquivos `*.test.ts`.
- Shared: `packages/shared/itinerary/**` (helper de validacao de modulos ativos vazios, se aplicavel).
- Mobile: `apps/mobile/app/(tabs)/index.tsx` (sininho + badge), componente/tela da central de notificacoes, `apps/mobile/app/creator-reviews.tsx`, `apps/mobile/src/components/reviews/PremiumReviewsSection.tsx`, modal/barreira de re-aceite de `LEGAL_VERSION` no `AuthContext`/checkout e `apps/mobile/src/services/api.ts`.

## 4. O que Ler (Economia de Tokens)
- `orquestra-de-prompts/sprint-pre-lancamento/00 - PROMPT MASTER ORQUESTRADOR.md`
- `RELATORIO-01.md` ate `RELATORIO-05.md` (conferir especialmente a nova `LEGAL_VERSION` do `RELATORIO-05.md`).
- Em `schema.prisma`: apenas `Notification`, `Review` e `Traveler`.
- Buscar pontualmente a rota `/approve` em `routes/admin.ts`, `routes/reviews.ts`, o botao `bell` em `apps/mobile/app/(tabs)/index.tsx` e `creator-reviews.tsx`.

## 5. Passo a Passo + Travas de Aceite
1. **TRAVA DE DEPENDENCIA (NAO PULAR):** confirme em disco que `RELATORIO-01.md` ate `RELATORIO-05.md` existem e estao concluidos, e que seus commits estao integrados na base. Se faltar algum, PARE e avise.
2. **Central de Notificacoes:** implementar `GET /api/notifications` (paginado, escopado ao `travelerId`), `PATCH /api/notifications/:id/read` e `PATCH /api/notifications/read-all`; substituir o aviso provisorio do sininho na Home por UI funcional em `en-US` com badge de nao lidas e estados vazios honestos.
3. **Resposta publica do criador as avaliacoes:** adicionar colunas aditivas via `prisma migrate diff --script` (NUNCA `migrate dev`) se necessarias; endpoint autenticado validando que o criador e dono do roteiro; e-mail idempotente ao viajante (`mailer.ts`, HTML escapado); UI em `creator-reviews.tsx` e `PremiumReviewsSection.tsx`.
4. **Trava de aprovacao para modulos ativos vazios:** em `POST /api/admin/itineraries/:id/approve`, recusar com 422 claro qualquer roteiro cujo modulo ativo esteja vazio (impedindo casos como 15 dias em branco).
5. **Re-aceite de `LEGAL_VERSION`:** expor `termsVersion` em `/me`/login, criar `POST /api/auth/traveler/accept-terms` e exigir re-aceite no app quando `termsVersion !== LEGAL_VERSION` (usando `VamoButton` e `confirm()`/`notify()`, nunca `Alert.alert`).
6. **Aceite Visual Obrigatorio + Testes:** capturar e inspecionar visualmente (mobile viewport e web) o drawer/tela de notificacoes, a resposta do criador no card de review e o modal de re-aceite (contraste, zero corte, zero sobreposicao). Rodar testes afetados primeiro e depois 1 vez as suites completas + `tsc --noEmit` nos 3 workspaces. Commitar nominalmente (nunca `git add .`), sem merge na `main` e sem publicar.

## 6. Entrega Obrigatoria em Disco + Protocolo de Handoff
- Commit na branch `grok/sprint1-08-notifications-reviews-gates` + gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-08.md` (commit, migrations geradas, arquivos alterados, resultados de testes, capturas inspecionadas e pendencias).
- Se a cota acabar no meio: commitar progresso parcial e gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/checkpoint-grok-08.md`.
