# Prompt 03 — Orcamento de memoria de upload (R-10), limpeza de private_documents e semver Multer

## 1. Motor e Lembrete de Conferencia
- **Plataforma / Motor:** Grok Build — **`Grok High`**
- **Contingencia 1:** `Claude Code (Sonnet)` · **Contingencia 2:** `Antigravity (Gemini Carbon High)`
- **Conferencia do operador:** confirme o seletor em `Grok High` antes de executar. Se divergir do `00 - PROMPT MASTER ORQUESTRADOR.md`, pare e pergunte.

## 2. Branch Obrigatoria
- Base: `origin/integracao/sprint-pre-lancamento` (criada a partir de `origin/main` @ `4429572`) → criar/usar branch **`grok/sprint1-03-uploads-docs`**.
- Rode `git branch --show-current` antes de qualquer edicao.

## 3. Arquivos Permitidos (Intersecao Zero)
Edite **exclusivamente** estes arquivos:
- `apps/backend/src/lib/uploadGuard.ts`
- `apps/backend/src/routes/uploads.ts`
- `apps/backend/src/routes/private-docs.ts`
- `apps/backend/src/routes/traveler-trip-center.ts`
- `apps/backend/src/lib/storage.ts`
- `apps/backend/scripts/cleanup-orphan-private-docs.ts` *(novo)*
- `apps/backend/src/security/phase2-private-docs.test.ts`
- `apps/backend/src/security/phase4-uploads.test.ts`

## 4. O que Ler (Economia de Tokens)
- `orquestra-de-prompts/sprint-pre-lancamento/00 - PROMPT MASTER ORQUESTRADOR.md`
- `docs/VERIFICACAO-PLANO-SEGURANCA-2026-11-07.md` (apenas secao `R-10` e paragrafo do Multer na linha ~209).
- `uploadGuard.ts`, `uploads.ts`, `private-docs.ts`, `lib/privateDocs.ts` (somente leitura para reaproveitar mapeamento de referencias), `lib/storage.ts` e trecho de upload em `traveler-trip-center.ts`.

## 5. Passo a Passo + Travas de Aceite
1. **R-10 (orcamento de bytes em voo para Render Starter 512 MB):**
   - Em `uploadGuard.ts`, adicionar controle global de **bytes em voo** (`UPLOAD_MAX_INFLIGHT_BYTES`, default conservador `128 * 1024 * 1024`) e reduzir `UPLOAD_MAX_CONCURRENT` padrao de `12` para `4`, garantindo liberacao idempotente em `finish`, `close`, `aborted`, timeout e erro.
   - Em `uploads.ts`, `storage.ts` e `traveler-trip-center.ts`, minimizar retencao de buffers simultaneos em RAM (usar stream quando suportado e apagar temporarios em `finally`).
2. **Limpeza de `private_documents` orfaos:** criar `apps/backend/scripts/cleanup-orphan-private-docs.ts` em modo **`--dry-run` por padrao** (`--apply` explicito, `--older-than-hours 24`), verificando todas as referencias reais de `Itinerary` (`travelProofUrl`, `cost.proofFiles`, `receiptUrl` em `spendingProfile`/`estimatedSpending` e JSONs de modulos). Nunca rodar `--apply` contra producao.
3. **Semver estrito em `phase4-uploads.test.ts`:** atualizar a assercao de versao para exigir `multer >= 2.5.0` e `express >= 4.22.3` (em vez de apenas major `>= 2`), alem de adicionar os testes de estouro/liberacao de `UPLOAD_MAX_INFLIGHT_BYTES` e deteccao de orfaos em `phase2-private-docs.test.ts`.
4. **Testes e Git:** preservar `R-05`, `R-08` e `R-13`. Rodar apenas `phase4-uploads.test.ts` e `phase2-private-docs.test.ts` com `--import ./src/test/setup.ts` durante a edicao, e 1 vez a suite completa do backend + `tsc --noEmit` no final. Commitar nominalmente (nunca `git add .`), sem merge e sem publicar.

## 6. Entrega Obrigatoria em Disco + Protocolo de Handoff
- Commit na branch `grok/sprint1-03-uploads-docs` + gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-03.md` (commit, calculo do novo teto de RAM vs 512 MB, arquivos alterados, resultados dos testes, pendencias).
- Se a cota acabar no meio: commitar progresso parcial e gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/checkpoint-grok-03.md`.
