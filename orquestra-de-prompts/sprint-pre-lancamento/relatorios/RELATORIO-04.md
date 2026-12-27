# RELATORIO-04 — Qoder — TS VamoButton, CI 3 workspaces + shared, pontas soltas mobile

- **Data:** 2026-12-27
- **Branch:** `qoder/sprint1-04-ts-ci-mobile` (base `origin/integracao/sprint-pre-lancamento` @ `01c07e4`)
- **Commit:** `3c2ad58` — `fix(mobile/CI): corrige TS2322 no VamoButton, traduz "Clear filters" e endurece tests.yml`
- **Motor usado:** Qoder com **`Qwen3.8-Flash`** (Contingencia 1 da tabela do master). O seletor `Qwen4-Max` nao estava ativo na sessao; nenhuma acao proibida (`Sonus`/`Cantus`) foi usada. Registrar a divergencia para o orquestrador (prompt 11).
- **Sem merge na `main`, sem push, sem publicacao** (conforme ordem do operador).

## 1. Arquivos alterados (intersecao zero respeitada)

| Arquivo | Mudanca |
| :--- | :--- |
| `apps/mobile/src/components/common/VamoButton.tsx` | Linha 97: `borderColor: palette.border ?? undefined` — elimina o TS2322 (`palette.border` e `string \| null`). Visual identico: variantes sem borda seguem com `borderWidth: 0`; a variante `ghost` mantem `theme.colors.primary`. |
| `apps/mobile/app/(tabs)/itineraries.tsx` | Linha 251: `'Limpar filtros'` → `'Clear filters'`. |
| `.github/workflows/tests.yml` | Job unico agora roda, na ordem: `npm ci` → `prisma generate` → **tsc backend** → **tsc site** → **testes shared** → testes backend → **tsc mobile** → testes mobile. |
| `apps/mobile/app/help/contact-support.tsx` | **Nao alterado** — ver secao 3. |

## 2. Typechecks e testes (validacao local, zero erros)

| Verificacao | Resultado |
| :--- | :--- |
| `npx tsc --noEmit` em `apps/backend` | ✅ 0 erros (requer `npx prisma generate` antes — por isso o CI gera o client antes do typecheck) |
| `npx tsc --noEmit` em `apps/site` | ✅ 0 erros (`next-env.d.ts` esta versionado, entao o typecheck funciona sem build previo no CI) |
| `npx tsc --noEmit` em `apps/mobile` | ✅ 0 erros apos fix do VamoButton |
| `packages/shared` (`npx tsx --test`) | ✅ 55/55 passaram |
| `apps/mobile` (`npx tsx --test src app`) | ✅ 233/233 passaram |

Nota de ambiente: o repo local estava com `node_modules` dessincronizado do lockfile (`@vercel/analytics` declarado e presente no `package-lock.json`, mas ausente na maquina), o que gerava 2 erros falsos em `webAnalytics.web.ts`. Resolvido com `npm ci` — nenhuma mudanca de codigo foi necessaria.

## 3. Decisao de `SUPPORT_EMAIL` (PENDENTE do Diego)

- O prompt descrevia um literal `'suporte@vamotrips.com'` na linha 26 de `contact-support.tsx`. **Isso nao existe mais**: a tela ja importa a fonte unica `SUPPORT_EMAIL` de `packages/shared/legal/index.ts`, que vale **`contact@vamotrips.com`**.
- Conflito real persiste entre `contact@vamotrips.com` (codigo) e `vamoappviagens@gmail.com` (docs legais / Play Store). A constante fica em `packages/shared/legal/index.ts`, arquivo de **propriedade do prompt 05** — fora da intersecao permitida aqui, entao **nada foi alterado**.
- Foi perguntado ao Diego qual e-mail manter e a pergunta nao foi respondida durante a execucao. **Nenhum dos dois valores foi aplicado.** Decisao transferida para a integracao / prompt 05. Quando o Diego escolher, a mudanca e de 1 linha em `packages/shared/legal/index.ts` (opcao recomendada pelo app: manter `contact@vamotrips.com`, dominio proprio).

## 4. `scan-portuguese.py` (somente leitura, nada editado fora da lista)

Rodado como `python3 scripts/scan-portuguese.py apps/mobile/app apps/mobile/src packages/shared`. O scanner e baseado em dicionario macOS e gera muitos falsos positivos (`payouts`, `debug`, nomes proprios). Achados de portugues real **fora dos 4 arquivos permitidos** (reportados, nao corrigidos):

- `apps/mobile/src/features/trip-center/fileCategories.ts:21-27` — rotulos de categoria em PT: `voos`, `hospedagem`, `ingressos`, `passeios`, `documentos`, `seguro`, `transporte`.
- `apps/mobile/src/features/trip-center/AddChecklistItemModal.tsx:34,54` — `financas`, `outros` (strings de UI).
- `apps/mobile/src/features/trip-center/ChecklistTab.tsx:114` — `uteis`.
- `apps/mobile/src/hooks/useCart.tsx:287` — `adicionou`/`carrinho` (aparenta ser nome de evento de analytics, nao UI).
- `apps/mobile/app/register.tsx:64`, `write-review.tsx:240`, `(tabs)/cart.tsx:211` — fragmentos PT (`criou`/`conta`, `avaliacao`, `clicou`/`comprar`); nos dois ultimos parecem nomes de eventos analytics / comentarios, conferir na triagem.
- `apps/mobile/app/help/contact-support.tsx:42` — `trackWebEvent('Pediu suporte', ...)`: nome de evento interno (nao visivel ao usuario). **Deixado de proposito** — renomear evento de analytics e decisao separada.
- `packages/shared/legal/index.ts:185-330` e `packages/shared/itinerary/constants.ts:231-234` — termos juridicos e rotulos de categoria de comida em PT (`italiana`, `padaria`, etc.). `legal/index.ts` e do prompt 05; `constants.ts` nao esta em nenhuma branch da onda 1 — triar no prompt 11.

Nenhum portugues residual de UI ficou nos 4 arquivos do prompt 04 apos as correcoes.

## 5. Travas de aceite

1. TS2322 corrigido sem alterar visual de variantes — ✅
2. `'Clear filters'` aplicado — ✅
3. `SUPPORT_EMAIL` — ⚠️ perguntado sem resposta; zero edicoes; decisao pendente (seção 3)
4. CI com `tsc --noEmit` dos 3 workspaces + testes `packages/shared` — ✅
5. 3 typechecks + testes shared/mobile verdes; commit nominal (sem `git add .`); sem merge/publicacao — ✅
