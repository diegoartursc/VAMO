# RELATORIO-09: reauditoria independente de segurança e PostgreSQL

- **Prompt:** `09 - [APOS 01-08] Claude Code (Opus) - Reauditoria independente de seguranca e PostgreSQL.md`
- **Motor:** Claude Code, Opus 5.6
- **Data:** 29/12/2026
- **Branch:** `claude/sprint1-09-reaudit`, a partir de `2855e6f` + PR 65 + PR 66 (`1cddefa`)
- **Commit das correções:** `8c661a9`
- **Merge na integração ou na `main`:** não. **Publicação:** não. **Banco de produção:** só leitura.
- **Parecer:** aprovado no código local; produção depende da homologação e dos pré-requisitos em `docs/VERIFICACAO-SEGURANCA-PRE-LANCAMENTO.md`.

## Desvios do prompt
1. **Trava de dependência:** 07B (segurança do Next.js) e 08 (notificações e aceite dos termos) não estavam na integração. A execução parou e avisou. O Diego respondeu "corrige tudo antes de publicar", então os dois foram juntados só nesta branch.
2. **Somente auditoria:** pela mesma resposta, as falhas foram corrigidas aqui em vez de devolvidas. Por isso não há arquivo `devolucao-*.md`.

## O que foi corrigido
Tabela completa (N-01 a N-10) no parecer. Arquivos:
- **Banco:** `apps/backend/prisma/migrations/20261229210000_enable_rls_currency_rates/`
- **Backend:** `routes/payments.ts`, `routes/admin.ts`, `routes/reviews.ts`, `routes/questions.ts`, `scripts/cleanup-orphan-private-docs.ts`
- **Shared:** `legal/index.ts`
- **App:** `AuthContext.tsx`, `MyRouteView.tsx`, `AddFileModal.tsx`; `VamoConfirmHost.tsx` no PR 66
- **Site:** `page.tsx`, `criadores`, `cadastro`, `login`, `layout.tsx`, `HeroSection.tsx`, `GlobalHeader.tsx`, `lib/auth.ts`, `lib/api.ts`, `globals.css`
- **Dependências:** `package-lock.json`
- **Testes:** `migrations-rls.test.ts` e `reaccept.test.ts` novos; `payments.app-return`, `admin.approve` e `phase2-private-docs` ampliados

## Testes
- Tipos dos 3 apps: 0 erros. Testes: 521 de 521. Builds do site e do app: passaram.
- PostgreSQL 17.10 descartável: 23 migrations, 10 invariantes, `temporary_cluster_removed=true`.
- `npm audit --omit=dev`: backend 0, site 0, monorepo 19 sem crítico (antes 23, com 1 crítico).
- Cadastro do site no navegador: sem aceite não envia; com aceite envia `acceptTerms: true`. API simulada.
- 409 de avaliação, resposta e pergunta simultâneas: provado no PostgreSQL 17, sem teste próprio na suíte.

## Capturas
`capturas-09/` (site em celular e computador). A foto de fundo da home não aparece porque a rede desta sessão bloqueia o Unsplash. As telas de notificações e aceite estão em `capturas-08/`. No app, foram abertas início, login, cadastro, recuperar senha e notificações nos dois tamanhos: sem erro de página, rolagem lateral ou português.

## Pendências e dono
| Pendência | Dono |
|---|---|
| Autorizar a integração de 07B, 08 e desta branch | Diego |
| Testar os avisos em iPhone real antes de versão iOS | Diego |
| Conferir os totais do banco e atualizar o `CLAUDE.md` | Diego |
| Decidir sobre remover `/agencia/*` e `/criador/*` e sobre a segunda trava do Supabase | Diego |
| Compra real de ponta a ponta | Prompt 10 (roteiro de testes) |
| Atualização do Expo | Pós-lançamento |
