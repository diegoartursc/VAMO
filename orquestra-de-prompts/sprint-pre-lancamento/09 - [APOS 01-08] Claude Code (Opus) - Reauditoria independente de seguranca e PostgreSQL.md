# Prompt 09 — [APOS 01-08] Reauditoria independente de seguranca, PostgreSQL descartavel e aceite visual

## 1. Motor e Lembrete de Conferencia
- **Plataforma / Motor:** Claude Code — **`Opus`** *(para auditoria arquitetural de diffs e parecer final)*
- **Nota critica de cota/cache (Claude Code):** se precisar rodar automacao no Chrome/builds pesados para capturas visuais, faca em **sessao nova separada em `Sonnet`** (nunca alternar `Opus ↔ Sonnet` na mesma conversa). Em sessao local sem precisar de banco real, manter `touch .claude/skip-boot`.
- **Contingencia 1:** `Codex (GPT-6.3 Astra)` · **Contingencia 2:** `Antigravity (Gemini Neon High)`

## 2. Branch Obrigatoria
- Base: `integracao/sprint-pre-lancamento` (ja com os merges de `01` a `08`) → criar/usar branch **`claude/sprint1-09-reaudit`**.
- Rode `git branch --show-current` antes de iniciar.

## 3. Arquivos Permitidos (Intersecao Zero)
Modo **somente auditoria** (nao editar codigo de aplicacao):
- `docs/VERIFICACAO-SEGURANCA-PRE-LANCAMENTO.md` *(novo relatorio formal)*
- Evidencias/scripts de verificacao isolados em `docs/security/` (se necessario registrar novas provas reproduziveis)

## 4. O que Ler (Economia de Tokens)
- `orquestra-de-prompts/sprint-pre-lancamento/00 - PROMPT MASTER ORQUESTRADOR.md`
- `RELATORIO-01.md` ate `RELATORIO-08.md`
- `docs/VERIFICACAO-PLANO-SEGURANCA-2026-11-07.md` e `docs/security/evidencias-2026-11-07/README.md`
- `git diff 4b49227..HEAD` focado nos modulos alterados.

## 5. Passo a Passo + Travas de Aceite
1. **TRAVA DE DEPENDENCIA (NAO PULAR):** confirme em disco que `RELATORIO-01.md` ate `RELATORIO-08.md` existem e que todas as branches `01..08` foram integradas em `integracao/sprint-pre-lancamento`. Se faltar qualquer uma, PARE e avise.
2. **Bateria automatizada e PostgreSQL 17 descartavel:**
   - Executar suites completas (`backend` com `src/test/setup.ts`, `mobile`, `shared`), `tsc --noEmit` nos 3 workspaces, `npm run build:mobile`, `npm run build:site` e `npm audit --omit=dev`.
   - Executar os scripts de `docs/security/evidencias-2026-11-07/scripts/` e o runner PostgreSQL 17 descartavel (`vamo-reaudit-20261106-run-postgres.py`), validando todas as migrations SQL em banco limpo, o fechamento de `R-01`..`R-13` e `temporary_cluster_removed=true`.
3. **Ataque aos codigos novos (Prompts 01–08):** testar/auditar IDOR em `/api/notifications`, ownership na resposta de avaliacoes, escape HTML nos novos e-mails, trava de modulos vazios, re-aceite de `LEGAL_VERSION`, `zod` v4, zero placeholders `[...]` em `legal/index.ts` e seguranca de `cleanup-orphan-private-docs.ts`.
4. **Inspecao Visual Obrigatoria:** validar capturas reais das novas telas/componentes do mobile e do `apps/site` traduzido (sem texto cortado, sem sobreposicao, sem portugues residual).
5. **Parecer formal:** gravar `docs/VERIFICACAO-SEGURANCA-PRE-LANCAMENTO.md` separando **Codigo local**, **Homologacao** e **Pre-requisitos de Producao**. Se reprovar qualquer item, gerar tambem `orquestra-de-prompts/sprint-pre-lancamento/relatorios/devolucao-<ferramenta>.md` no formato estrito do Orquestrador. Commitar nominalmente, sem merge na `main`.

## 6. Entrega Obrigatoria em Disco + Protocolo de Handoff
- Commit na branch `claude/sprint1-09-reaudit` + gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-09.md` (+ `devolucao-<ferramenta>.md` caso haja reprovacao).
- Se a cota acabar no meio: gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/checkpoint-claude-09.md`.
