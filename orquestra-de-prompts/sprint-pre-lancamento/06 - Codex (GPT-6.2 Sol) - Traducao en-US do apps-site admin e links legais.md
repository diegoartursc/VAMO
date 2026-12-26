# Prompt 06 — Traducao en-US do apps/site (admin e dashboards) e links legais no rodape

## 1. Motor e Lembrete de Conferencia
- **Plataforma / Motor:** Codex — **`GPT-6.2 Sol (esforco Medio)`** *(ou agente `Dot`)*
- **Contingencia 1:** `Codex (GPT-6 Luna)` · **Contingencia 2:** `Grok Build (Grok High)`
- **Conferencia do operador:** confirme o seletor em `GPT-6.2 Sol` com esforco **Medio** (**PROIBIDO** usar `GPT-6.3 Astra` nesta tarefa). Se divergir do `00 - PROMPT MASTER ORQUESTRADOR.md`, pare e pergunte.

## 2. Branch Obrigatoria
- Base: `origin/integracao/sprint-pre-lancamento` (criada a partir de `origin/main` @ `4429572`) → criar/usar branch **`codex/sprint1-06-site-en-us`**.
- Rode `git branch --show-current` antes de qualquer edicao.

## 3. Arquivos Permitidos (Intersecao Zero)
Edite **exclusivamente** arquivos de UI/paginas dentro de `apps/site/src/app/**` e `apps/site/src/components/**`:
- `apps/site/src/app/admin/**`
- `apps/site/src/app/dashboard/**`
- `apps/site/src/app/perfil/**`
- Componentes de rodape/paginas publicas em `apps/site/src/components/**` e `apps/site/src/app/**`
- **PROIBIDO editar `apps/site/src/lib/auth.ts`** (exclusivo do Prompt 01) e **PROIBIDO editar qualquer arquivo fora de `apps/site/`**.

## 4. O que Ler (Economia de Tokens)
- `orquestra-de-prompts/sprint-pre-lancamento/00 - PROMPT MASTER ORQUESTRADOR.md`
- Listar os arquivos de `apps/site/src/app/admin`, `apps/site/src/app/dashboard`, `apps/site/src/app/perfil` e o componente de rodape publico. Ignorar rotas legadas desativadas (`/admin/agencias` continua 404).

## 5. Passo a Passo + Travas de Aceite
1. **Traducao completa para `en-US`:** traduzir titulos, tabelas, botoes, filtros, modais, toasts, estados vazios e mensagens de validacao do painel Admin e dos dashboards web do criador em `apps/site`, usando a mesma terminologia do mobile (`Itinerary`, `Creator`, `Traveler`, `Payout`, `Refund`, `Pending review`, `Approved`, `Active`, `Rejected`) e formatos americanos (MM/DD/YYYY e `USD` via `market.ts`). Preservar 100% das rotas URL, chaves de API, `AdminDataProvider` e `uploadPrivateDoc`.
2. **Links legais no rodape publico:** garantir que os 4 documentos legais (`/termos`, `/privacidade`, `/reembolsos`, `/termos-criadores` ou rotas equivalentes existentes em `apps/site/src/app/`) estejam visiveis e clicaveis no rodape publico com labels em `en-US`.
3. **Aceite Visual Obrigatorio:** subir `apps/site` localmente (ou renderizar rotas estaticas) e inspecionar visualmente com capturas reais (desktop e mobile) o rodape publico, login admin e telas principais traduzidas (legibilidade, zero texto truncado/sobreposto, zero sobra em portugues).
4. **Testes e Git:** rodar `npx tsc --noEmit -p apps/site/tsconfig.json` e `npm run build:site`. Commitar arquivos nominalmente (nunca `git add .`), sem merge e sem publicar.

## 6. Entrega Obrigatoria em Disco + Protocolo de Handoff
- Commit na branch `codex/sprint1-06-site-en-us` + gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-06.md` (commit, arquivos traduzidos, confirmacao dos 4 links legais, resultado do `tsc`/`build:site`, evidencia da inspecao visual e pendencias).
- Se a cota acabar no meio: commitar progresso parcial e gravar `orquestra-de-prompts/sprint-pre-lancamento/relatorios/checkpoint-codex-06.md`.
