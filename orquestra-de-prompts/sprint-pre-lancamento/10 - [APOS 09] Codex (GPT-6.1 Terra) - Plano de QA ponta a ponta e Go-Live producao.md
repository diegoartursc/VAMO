# Prompt 10 — [APOS 09] Criar runbook executavel de QA ponta a ponta e Go-Live em producao

## 1. Motor e Lembrete de Conferencia
- **Plataforma / Motor:** Codex — **`GPT-6.1 Terra (esforco Baixo)`**
- **Contingencia 1:** `Codex (GPT-6.2 Sol - esforco Medio)` · **Contingencia 2:** `Claude Code (Sonnet)`
- **Conferencia do operador:** confirme o seletor em `GPT-6.1 Terra` com esforco **Baixo** (**PROIBIDO** usar `GPT-6.3 Astra` nesta documentacao estruturada).

## 2. Branch Obrigatoria
- Base: `integracao/sprint-pre-lancamento` (apos Prompt 09 aprovado sem devolucoes pendentes) → criar/usar branch **`codex/sprint1-10-runbook-golive`**.
- Rode `git branch --show-current` antes de editar.

## 3. Arquivos Permitidos (Intersecao Zero)
Edite **exclusivamente**:
- `docs/RUNBOOK-QA-GOLIVE.md` *(novo)*

## 4. O que Ler (Economia de Tokens)
- `orquestra-de-prompts/sprint-pre-lancamento/00 - PROMPT MASTER ORQUESTRADOR.md`
- `RELATORIO-01.md` ate `RELATORIO-09.md` e `docs/VERIFICACAO-SEGURANCA-PRE-LANCAMENTO.md`
- `docs/STRIPE-PRODUCAO.md` e `docs/play-store/LISTING.md`

## 5. Passo a Passo + Travas de Aceite
1. **TRAVA DE DEPENDENCIA (NAO PULAR):** confirme em disco que `RELATORIO-09.md` existe e verifique se ha alguma `devolucao-*.md` aberta. Se o Prompt 09 tiver reprovado algum bloqueador P0 ainda nao corrigido, PARE e avise o operador.
2. **Redigir `docs/RUNBOOK-QA-GOLIVE.md`** com checklists executaveis (`[ ]`), comandos copy-paste seguros (sem nenhum segredo real) e criterios objetivos de aceite/rollback cobrindo:
   - **Portao Pre-Deploy:** backup do banco, query SQL read-only de duplicatas em `faq_answers`/`reviews` (do `RELATORIO-01.md`) e plano de rollback.
   - **Paineis e Env Vars:** Render (`JWT_SECRET`, `TRUST_PROXY_HOPS=2` + teste `curl`, `ALLOWED_ORIGINS`, `APP_BASE_URL`, `ADMIN_APP_URL`, `PUBLIC_BACKEND_URL`, `STRIPE_SECRET_KEY` `rk_live_`, `STRIPE_WEBHOOK_SECRET`, `UPLOAD_MAX_CONCURRENT`, `UPLOAD_MAX_INFLIGHT_BYTES`, `Health Check Path = /health`), Stripe LIVE (7 eventos + `refund.updated` e `refund.failed`), Vercel (`vamo` e `vamo-admin`), Supabase Pro (backups + RLS), GitHub privado + 2FA + Sentry.
   - **Scripts de migracao pos-deploy (sempre dry-run → autorizacao → apply):** `migrate-proofs-to-private.ts`, `reconcile-sales.ts`, `cleanup-orphan-private-docs.ts`.
   - **QA Ponta a Ponta em Producao:** viajante, criador (Connect 80/20, resposta a review, trava de modulo vazio), admin, 14+ e-mails, iOS Safari / Android Chrome / Desktop, rede lenta e app ocioso.
   - **Google Play / App Store e Primeiras 48h:** build local (`scripts/android-build.sh`), teste em celular Android real, External Offers EUA, monitoramento de `needs_attention` / webhooks / `/health`.
3. **Git:** commitar nominalmente `docs/RUNBOOK-QA-GOLIVE.md`, sem merge na `main` e sem publicar.

## 6. Entrega Obrigatoria em Disco + Protocolo de Handoff
- Commit na branch `codex/sprint1-10-runbook-golive` + gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-10.md`.
- Se a cota acabar no meio: gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/checkpoint-codex-10.md`.
