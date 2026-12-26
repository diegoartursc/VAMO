# Prompt 05 — Revisao legal EUA (LLC Florida), termos e dossie para advogado/contador

## 1. Motor e Lembrete de Conferencia
- **Plataforma / Motor:** Claude Code — **`Opus`**
- **Contingencia 1:** `Codex (GPT-6.2 Sol - esforco Medio)` · **Contingencia 2:** `Antigravity (Gemini Carbon High)`
- **Conferencia do operador:** confirme o seletor em `Opus` (nunca alternar `Opus ↔ Sonnet` na mesma conversa). Se abrir sessao local na pasta VAMO, rode `touch .claude/skip-boot` antes para nao ligar o backend no Supabase de producao.

## 2. Branch Obrigatoria
- Base: `origin/integracao/sprint-pre-lancamento` (criada a partir de `origin/main` @ `4429572`) → criar/usar branch **`claude/sprint1-05-legal-us-llc`**.
- Rode `git branch --show-current` antes de qualquer edicao.

## 3. Arquivos Permitidos (Intersecao Zero)
Edite **exclusivamente** estes arquivos:
- `packages/shared/legal/index.ts`
- `apps/mobile/app/how-you-get-paid.tsx`
- `apps/mobile/app/help/index.tsx`
- `docs/DOSSIE-ADVOGADO-CONTADOR-EUA.md` *(novo)*

## 4. O que Ler (Economia de Tokens)
- `orquestra-de-prompts/sprint-pre-lancamento/00 - PROMPT MASTER ORQUESTRADOR.md`
- `packages/shared/legal/index.ts` e `packages/shared/itinerary/commission.ts`
- `apps/mobile/app/how-you-get-paid.tsx` e `apps/mobile/app/help/index.tsx`
- `git show 1361ba09` e `git show abb89588` (somente leitura: commits locais com dados da LLC na Florida ainda nao integrados na `main`)

## 5. Passo a Passo + Travas de Aceite
1. **Resgate e confirmacao dos dados da LLC (Florida):** ler `git show 1361ba09` e `abb89588` e **confirmar com o Diego** razao social exata, estado (`Florida`), endereco comercial e e-mail antes de substituir `[COMPANY LEGAL NAME], LLC`, `[STATE]` e `[BUSINESS MAILING ADDRESS]` em `packages/shared/legal/index.ts`. Zero placeholders `[...]` podem restar (bloqueador da Google Play e Stripe).
2. **Revisao dos 4 documentos legais (`terms`, `privacy`, `refunds`, `creators`) para EUA / USD:**
   - Alinhar `LEGAL_VERSION` e `LEGAL_LAST_UPDATED` (o Prompt 08 usara `LEGAL_VERSION` para re-aceite).
   - Politica de reembolso (7 dias, defeito/divergencia, chargeback), CCPA/CPRA + exclusao real via `delete-account` (vendas financeiras mantidas anonimizadas).
   - Termos do Criador: comissao **20% VAMO / 80% roteirista** (VAMO absorve taxa Stripe), retenção de 7 dias via Stripe Connect Express, reversao em estorno/disputa, formulario fiscal EUA (**W-9 / 1099**) e regra para criadores fora dos EUA.
3. **Alinhamento no app (`en-US`):** revisar `how-you-get-paid.tsx` e `help/index.tsx` para refletir comissao, prazo, reembolso e orientacao fiscal sem configurar consultoria juridica/tributaria.
4. **Dossie profissional (`docs/DOSSIE-ADVOGADO-CONTADOR-EUA.md`):** redigir em portugues objetivo as perguntas fechadas para o advogado americano (foro/arbitragem Florida, CCPA/CPRA, reembolso digital, FTC reviews, External Offers Google Play) e para o contador (sales tax estadual / Stripe Tax, 1099-K/1099-NEC, W-8BEN/repasse internacional e relacao LLC ↔ socios no Brasil).
5. **Testes e Git:** rodar testes de `packages/shared`. Commitar arquivos nominalmente (nunca `git add .`), sem merge e sem publicar.

## 6. Entrega Obrigatoria em Disco + Protocolo de Handoff
- Commit na branch `claude/sprint1-05-legal-us-llc` + gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-05.md` (commit, nova `LEGAL_VERSION`, confirmacao de zero `[...]`, arquivos alterados, pendencias externas de advogado/contador).
- Se a cota acabar no meio: commitar progresso parcial e gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/checkpoint-claude-05.md`.
