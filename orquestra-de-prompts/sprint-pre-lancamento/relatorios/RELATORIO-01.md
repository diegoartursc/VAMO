# RELATORIO-01 — R-06, R-12, testes rk_, índices únicos, delete-account e refresh no site

- **Prompt:** `orquestra-de-prompts/sprint-pre-lancamento/01 - Grok Build (Grok High) - Fechar R-06 R-12 indices unicos e delete-account.md`
- **Branch:** `grok/sprint1-01-auth-config`
- **Base:** `origin/integracao/sprint-pre-lancamento` @ `01c07e4` (criada a partir de `origin/main` @ `4429572`)
- **Commit do código:** `99aef931b77042b1cc0acb25390cddadb98088f4`
- **Follow-up da revisão do PR #62:** ver seção no final deste arquivo.
- **Merge / deploy / publicação:** não feitos
- **`2a62d48` (rk_):** já é ancestral de `4429572`. O suporte `rk_` em `lib/config.ts` foi preservado; não houve cherry-pick.

## Arquivos alterados

- `apps/backend/src/routes/traveler-auth.ts`
- `apps/backend/src/lib/sessions.ts`
- `apps/backend/src/lib/config.ts`
- `apps/backend/prisma/schema.prisma`
- `apps/backend/prisma/migrations/20261226220000_unique_faq_answers_and_reviews/migration.sql` *(novo, gerado offline)*
- `apps/site/src/lib/auth.ts`
- `apps/backend/src/security/phase1-auth.test.ts`
- `apps/backend/src/security/config.test.ts`
- `apps/backend/src/security/phase4-account.test.ts`
- `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-01.md` *(este relatório)*

## O que foi feito

### R-06 — corrida login × reset-password
O login copia `passwordHash` e `passwordChangedAt` **antes** do bcrypt. `startSession` reconferir esses valores no banco imediatamente antes do `INSERT` da sessão e de novo depois. Se a credencial mudou, a sessão recém-criada é revogada (`stale_credentials`) e o login responde 401. Coberto pelo cenário da reauditoria (INSERT atrasado enquanto o reset conclui). Depois do commit do reset, as sessões são revogadas de novo, para cobrir um INSERT que ainda via a credencial antiga sob READ COMMITTED. Se essa segunda revogação falhar, o reset ainda responde 200 e envia o e-mail: a senha já foi gravada e o token já foi consumido.

### R-12 + rk_
`ALLOW_DEMO_PURCHASES=true` com `DATABASE_URL` remoto passou a ser **fatal**, inclusive com `NODE_ENV=test`. Continua fatal fora de teste. `rk_test_` segue aceita fora de produção; `rk_live_` fora de produção continua fatal; produção com `rk_live_` + webhook sobe.

### Índices únicos (offline)
- `faq_answers(questionId)` único
- `reviews(travelerId, itineraryId)` único

SQL gerado com:

```bash
cd apps/backend
npx prisma migrate diff \
  --from-schema-datamodel /tmp/schema.prisma.old \
  --to-schema-datamodel prisma/schema.prisma \
  --script
npx prisma generate
```

Não rodei `prisma migrate dev`, `reset`, `seed` nem `migrate deploy`. A migration **não** foi aplicada no Supabase.

No PostgreSQL, `NULL` em `reviews.itineraryId` não colide: avaliações só de pacote continuam permitidas.

### Delete-account
`POST /api/auth/traveler/delete-account` remove avatar e capa no storage (`profile/…`, URL local `/uploads/profile/` ou pública `vamo-uploads`) **depois** da transação de anonimização. Se a transação falhar, a conta ativa mantém as imagens. Arquivo ausente ou erro de remoção só registra log; a anonimização segue.

### Refresh no site
`apps/site/src/lib/auth.ts` ganhou `refreshSession()` com single-flight e rotação (`POST /auth/traveler/refresh`). `getSession()` renova o access expirado mesmo com sessão local de traveler, e reidrata pelo `GET /auth/traveler/me`. Falha transitória de refresh (rede, 429, 5xx) não apaga o refresh token. `logout()` revoga no servidor com o access e também com o refresh no body, para encerrar a sessão mesmo com access vencido; depois limpa o navegador. Refresh atrasado não regrava tokens. O fetch de refresh aborta em 4s e, em falha transitória, tenta de novo na hora para recuperar a rotação dentro da janela de graça.

## Query SQL read-only (duplicatas antes do deploy)

Rodar **somente leitura** no banco de produção **antes** de aplicar a migration. Se qualquer consulta devolver linha, **não** aplicar o índice único até limpar as duplicatas.

```sql
-- faq_answers: mais de uma resposta para a mesma pergunta
SELECT "questionId", COUNT(*) AS total
FROM faq_answers
GROUP BY "questionId"
HAVING COUNT(*) > 1;

-- reviews: o mesmo viajante avaliou o mesmo roteiro mais de uma vez
SELECT "travelerId", "itineraryId", COUNT(*) AS total
FROM reviews
WHERE "itineraryId" IS NOT NULL
GROUP BY "travelerId", "itineraryId"
HAVING COUNT(*) > 1;
```

## Testes

Ambiente isolado (`--import ./src/test/setup.ts`). Sem acesso ao Supabase.

Desenvolvimento (arquivos do prompt):

```bash
cd apps/backend
npx tsx --import ./src/test/setup.ts --test \
  src/security/phase1-auth.test.ts \
  src/security/config.test.ts \
  src/security/phase4-account.test.ts
```

Resultado: **37 pass, 0 fail**.

Suite completa do backend (1 vez, no final):

```bash
cd apps/backend
npx tsx --import ./src/test/setup.ts --test $(find src -name '*.test.ts')
```

Resultado: **185 pass, 0 fail**.

Typecheck:

```bash
cd apps/backend && npx tsc --noEmit   # ok
cd apps/site && npx tsc --noEmit      # ok
```

## Pendências

- Aplicar a migration no deploy do Render (`prisma migrate deploy` no start), **depois** das queries read-only acima. Esta execução não aplicou nada no banco.
- Os demais arquivos do site (`api.ts`, dashboards) não foram alterados: o prompt restringe a `apps/site/src/lib/auth.ts`. Quem chama `getAuthHeaders()` ainda não dispara o refresh sozinho; a renovação está em `refreshSession()` / `getSession()`.
- Sem merge na `main`, sem publicação e sem deploy.
- Mapear violação do índice único para 409 em `POST /api/reviews` e na rota de resposta de FAQ exigiria editar `reviews.ts` e `questions.ts`, fora da lista permitida deste prompt.

## Follow-up PR #62
- R-06: segunda `revokeAllSessions` depois do commit do reset.
- Delete-account: imagens de perfil só saem depois da anonimização.
- Site: refresh quando o access local expirou; fallback usa `/auth/traveler/me`.
- Recusados neste PR: 409 em corrida de review/FAQ (arquivos fora do prompt 01).

## Follow-up Bugbot no commit `7e968c0`
- Reset: falha na revogação pós-commit não vira 500; a troca já gravada permanece e o e-mail segue.
- Site: refresh transitório não desloga; logout espera o refresh em voo e ignora gravação atrasada de tokens.
- Site: refresh com timeout de 4s, para o logout não travar se a rede não responder.
- Refresh: retry imediato depois de timeout, para não perder o par já rotacionado.
- Logout: o backend aceita refresh no body quando o access já expirou.
