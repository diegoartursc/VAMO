# Prompt 04 — Corrigir TS VamoButton, endurecer CI 3 workspaces e limpar pontas soltas no mobile

## 1. Motor e Lembrete de Conferencia
- **Plataforma / Motor:** Qoder — **`Qwen4-Max`** (`0.4×`)
- **Contingencia 1:** `Qoder (Qwen3.8-Flash)` · **Contingencia 2:** `Grok Build (Grok High)`
- **Conferencia do operador:** confirme o seletor em `Qwen4-Max` (**PROIBIDO** usar `Sonus` ou `Cantus`). Se divergir do `00 - PROMPT MASTER ORQUESTRADOR.md`, pare e pergunte.

## 2. Branch Obrigatoria
- Base: `origin/integracao/sprint-pre-lancamento` (criada a partir de `origin/main` @ `4429572`) → criar/usar branch **`qoder/sprint1-04-ts-ci-mobile`**.
- Rode `git branch --show-current` antes de qualquer edicao.

## 3. Arquivos Permitidos (Intersecao Zero)
Edite **exclusivamente** estes 4 arquivos (proibido tocar em qualquer outro, inclusive `phase4-uploads.test.ts` que pertence ao Prompt 03):
- `apps/mobile/src/components/common/VamoButton.tsx`
- `.github/workflows/tests.yml`
- `apps/mobile/app/(tabs)/itineraries.tsx`
- `apps/mobile/app/help/contact-support.tsx`

## 4. O que Ler (Economia de Tokens)
- `orquestra-de-prompts/sprint-pre-lancamento/00 - PROMPT MASTER ORQUESTRADOR.md`
- `apps/mobile/src/components/common/VamoButton.tsx` (linhas 75–115)
- `.github/workflows/tests.yml`
- `apps/mobile/app/(tabs)/itineraries.tsx` (apenas linhas 235–260)
- `apps/mobile/app/help/contact-support.tsx` (linhas 1–45)

## 5. Passo a Passo + Travas de Aceite
1. **Corrigir `TS2322` em `VamoButton.tsx` (~linha 97):** `borderColor: palette.border` falha porque `palette.border` pode ser `null`. Ajustar para `palette.border ?? undefined` sem alterar visual de nenhum variante.
2. **String residual em portugues (`itineraries.tsx` ~linha 251):** trocar `'Limpar filtros'` por `'Clear filters'`. Se existir `scripts/scan-portuguese.py`, rodar apenas como verificacao de leitura e reportar no relatorio caso encontre algo fora destes 4 arquivos (nao editar arquivos fora da lista).
3. **E-mail de suporte (`contact-support.tsx` linha 26):** hoje usa `'suporte@vamotrips.com'`, enquanto docs legais e Play Store usam `'vamoappviagens@gmail.com'`. Pergunte ao Diego qual manter/aplicar antes de alterar essa constante.
4. **Endurecer `.github/workflows/tests.yml`:** adicionar `npx tsc --noEmit` para `apps/backend`, `apps/site` e `apps/mobile`, alem de executar os testes de `packages/shared`.
5. **Testes e Git:** validar os 3 `tsc --noEmit` (`backend`, `site`, `mobile`) com zero erros + testes de `packages/shared` e `apps/mobile`. Commitar arquivos nominalmente (nunca `git add .`), sem merge e sem publicar.

## 6. Entrega Obrigatoria em Disco + Protocolo de Handoff
- Commit na branch `qoder/sprint1-04-ts-ci-mobile` + gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-04.md` (commit, arquivos alterados, resultado dos 3 typechecks, decisao de `SUPPORT_EMAIL` e eventual achado do `scan-portuguese.py`).
- Se a cota acabar no meio: commitar progresso parcial e gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/checkpoint-qoder-04.md`.
