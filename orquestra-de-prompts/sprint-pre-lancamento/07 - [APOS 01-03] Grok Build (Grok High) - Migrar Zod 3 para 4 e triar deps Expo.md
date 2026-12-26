# Prompt 07 — [APOS 01-03] Migrar Zod 3 para 4 e triar dependencias Expo

## 1. Motor e Lembrete de Conferencia
- **Plataforma / Motor:** Grok Build — **`Grok High`**
- **Contingencia 1:** `Claude Code (Sonnet)` · **Contingencia 2:** `Codex (GPT-6.2 Sol - esforco Medio)`
- **Conferencia do operador:** confirme o seletor em `Grok High` antes de executar.

## 2. Branch Obrigatoria
- Base: branch `integracao/sprint-pre-lancamento` (ja contendo os merges de `01`, `02` e `03`) → criar/usar branch **`grok/sprint1-07-zod4-deps`**.
- Rode `git branch --show-current` antes de qualquer edicao.

## 3. Arquivos Permitidos (Intersecao Zero)
- `apps/backend/package.json`, `packages/shared/package.json` (se usar `zod`) e `package-lock.json`
- Arquivos de `apps/backend/src/**` e `packages/shared/**` que importam `zod`
- `docs/TRIAGEM-DEPENDENCIAS-EXPO.md` *(novo)*
- **Proibido** alterar telas de UI de `apps/mobile` ou `apps/site` (para nao colidir com o Prompt 08).

## 4. O que Ler (Economia de Tokens)
- `orquestra-de-prompts/sprint-pre-lancamento/00 - PROMPT MASTER ORQUESTRADOR.md`
- `RELATORIO-01.md`, `RELATORIO-02.md` e `RELATORIO-03.md` em `orquestra-de-prompts/sprint-pre-lancamento/relatorios/`
- Buscar apenas por `from 'zod'` / `from "zod"` no repositorio.

## 5. Passo a Passo + Travas de Aceite
1. **TRAVA DE DEPENDENCIA (NAO PULAR):** confirme no disco que `RELATORIO-01.md`, `RELATORIO-02.md` e `RELATORIO-03.md` existem e estao concluidos, e que seus commits estao integrados na base desta branch. Se faltar algum, PARE e avise.
2. **Migrar `zod` 3 → 4:** atualizar `zod` para v4 e adaptar breaking changes (`flatten`, `record`, mensagens, coercoes) mantendo 100% do rigor das validacoes de seguranca (tipo, tamanho, limites).
3. **Triagem `npm audit --omit=dev` (runtime vs build-only):** analisar as entradas restantes no monorepo (incluindo `expo-router → query-string → decode-uri-component 0.2.2`). **PROIBIDO** rodar `npm audit fix --force`, fazer downgrade do Expo, remover `expo-font` ou subir `stripe` acima de `^18`. Documentar resultado e plano para futuro upgrade do Expo SDK em `docs/TRIAGEM-DEPENDENCIAS-EXPO.md`.
4. **Testes e Git:** rodar `tsc --noEmit` nos 3 workspaces, suites completas (`backend` com `src/test/setup.ts`, `mobile`, `shared`), `npm run build:mobile`, `npm run build:site` e `npm audit --omit=dev`. Commitar nominalmente (nunca `git add .`), sem merge na `main` e sem publicar.

## 6. Entrega Obrigatoria em Disco + Protocolo de Handoff
- Commit na branch `grok/sprint1-07-zod4-deps` + gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-07.md` (commit, comparativo `npm audit` antes/depois, arquivos alterados, testes/builds, pendencias).
- Se a cota acabar no meio: commitar progresso parcial e gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/checkpoint-grok-07.md`.
