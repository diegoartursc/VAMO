# Prompt 11 — [APOS TODOS ANTERIORES] Consolidar relatorios, atualizar tasks e fechar Go-Live

## 1. Motor e Lembrete de Conferencia
- **Plataforma / Motor:** Antigravity — **`Orchestrator (Neon)`**
- **Contingencia 1:** `Claude Code (Sonnet)` · **Contingencia 2:** `Codex (GPT-6.2 Sol - esforco Medio)`
- **Conferencia do operador:** confirme o seletor em `Orchestrator (Neon)` (ou `Gemini Carbon High`).

## 2. Branch Obrigatoria
- Usar branch **`integracao/sprint-pre-lancamento`** (contendo os merges de `01` a `10`, ainda separada da `main`).
- Rode `git branch --show-current` antes de editar.

## 3. Arquivos Permitidos (Intersecao Zero)
- `orquestra-de-prompts/sprint-pre-lancamento/00 - PROMPT MASTER ORQUESTRADOR.md`
- `docs/LANCAMENTO-TASKS.md`
- `CLAUDE.md` *(apenas se novas env vars, migrations ou regras operacionais exigirem registro)*

## 4. O que Ler (Economia de Tokens)
- `RELATORIO-01.md` ate `RELATORIO-10.md` em `orquestra-de-prompts/sprint-pre-lancamento/relatorios/`
- `docs/VERIFICACAO-SEGURANCA-PRE-LANCAMENTO.md` e `docs/RUNBOOK-QA-GOLIVE.md`
- `docs/LANCAMENTO-TASKS.md` e `CLAUDE.md`

## 5. Passo a Passo + Travas de Aceite
1. **TRAVA DE DEPENDENCIA (NAO PULAR):** confirme em disco que `RELATORIO-01.md` ate `RELATORIO-10.md` existem, estao concluidos e que nao resta nenhum `devolucao-*.md` ou `checkpoint-*.md` aberto. Se faltar algum, PARE e avise.
2. **Auditoria final + aceite visual:** conferir que todas as entregas de UI (`06` e `08`) tiveram inspecao visual real aprovada na reauditoria (`09`).
3. **Atualizar documentacao viva:**
   - Marcar status final de todos os prompts em `00 - PROMPT MASTER ORQUESTRADOR.md`.
   - Atualizar `docs/LANCAMENTO-TASKS.md` marcando `[x]` apenas nos itens com evidencia comprovada em disco, limpando mencoes obsoletas a AUD/PF-CNPJ e linkando `VERIFICACAO-SEGURANCA-PRE-LANCAMENTO.md`, `DOSSIE-ADVOGADO-CONTADOR-EUA.md` e `RUNBOOK-QA-GOLIVE.md`.
   - Atualizar `CLAUDE.md` com novas env vars (`UPLOAD_MAX_INFLIGHT_BYTES`), novos eventos de webhook Stripe (`refund.updated`, `refund.failed`) e lembrete de remover `.claude/skip-boot`.
4. **Emitir Painel Go / No-Go:** separar o que esta 100% pronto para merge na `main` da lista ordenada de acoes manuais exclusivas do Diego. Commitar nominalmente em `integracao/sprint-pre-lancamento`, **sem** fazer merge na `main` e **sem** publicar ate o OK explicito do Diego.

## 6. Entrega Obrigatoria em Disco + Protocolo de Handoff
- Commit em `integracao/sprint-pre-lancamento` + gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-11.md` com o painel Go / No-Go completo.
