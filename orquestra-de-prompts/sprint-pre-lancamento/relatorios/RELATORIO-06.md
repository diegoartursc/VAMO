# Relatório 06 — Tradução en-US do site e links legais

- Data: 27/12/2026.
- Motor: GPT-6.2 Sol, esforço médio (confirmado pelo Diego).
- Status: implementação concluída, TypeScript e build aprovados. Aceite visual local das telas principais realizado com dados fictícios. QA integrado com contas reais permanece para a frente de testes do sprint.
- Base após fetch: `origin/integracao/sprint-pre-lancamento` @ `01c07e48aaebbb1272967d472017589d14ffe64c`.
- Branch: `codex/sprint1-06-site-en-us`.
- Commit da implementação: `4ce07710fd050168034e1d2db1ad3b42e34a3b74` (`feat(site): translate admin and creator portal to en-US`).
- Worktree isolada: `/tmp/vamo-sprint06`. O checkout principal estava na frente 04 e foi preservado. Nenhum push, merge ou deploy realizado.

## Implementação

- Tradução da interface de admin, moderação, criadores, usuários, finanças, reviews, câmbio, estados de carregamento, filtros, ações, toasts e modais.
- Tradução do dashboard de criador, itinerários, vendas, editores de roteiro/pacote, perfil, compras, favoritos e carrinho, incluindo prévia do roteiro, referência de custos e navegação compartilhada.
- Terminologia en-US (Itinerary, Creator, Traveler, Payout, Pending review, Approved, Active, Rejected), com formatos numéricos de data MM/DD/YYYY em listagens e locale/ moeda-base do mercado já definidos em `market.ts` (USD). Moeda original de itens e vendas é preservada.
- Layouts de navegação, cartões de moderação, lista de itinerários e editor ajustados para telas estreitas após inspeção real em 390 px. Preservados os valores persistidos das categorias de checklist, culinária e país do editor de pacote, usando rótulos em inglês na interface.
- URLs das rotas, chaves de API, `AdminDataProvider`, `uploadPrivateDoc` e `apps/site/src/lib/auth.ts` preservados. Rota legada `/admin/agencias` ficou fora da tradução.

## Rodapé público

| Rótulo | Rota | Verificação HTTP local |
|---|---|---|
| Terms of Use | `/termos` | 200 |
| Privacy Policy | `/privacidade` | 200 |
| Refund Policy | `/reembolsos` | 200 |
| Creator Terms | `/termos-criadores` | 200 |

As quatro âncoras foram encontradas no DOM em desktop e mobile, com os destinos esperados. As quatro páginas responderam HTTP 200 separadamente. O corpo da home está fora do escopo de tradução do prompt.

## Testes e aceite visual

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit -p apps/site/tsconfig.json` | Aprovado, exit 0 |
| `npm run build:site` | Aprovado, exit 0, 50 páginas estáticas geradas e rotas dinâmicas compiladas |
| `git diff --check` | Aprovado |
| Rodapé desktop/mobile | Quatro links legíveis, clicáveis e presentes |
| Admin login, overview e itinerários | Renderização local, em inglês, incluindo um item fictício pendente de revisão |
| Dashboard overview, lista de itinerários e novo roteiro | Renderização desktop/mobile, conteúdo e controles principais legíveis |
| Perfil | Renderização desktop/mobile com conta fictícia |

As capturas foram geradas a partir do Next.js local em modo de desenvolvimento, com dados de sessão e respostas de API simulados apenas no navegador isolado. Nenhum login real, dado pessoal, operação financeira ou chamada de mutação foi utilizado. O indicador laranja do Next.js é da sessão de desenvolvimento e não integra o layout de produção. O rodapé foi capturado como elemento para conferir os quatro links. A primeira passada detectou sobreposição na lista do criador, no editor e em cartões de moderação mobile. Os problemas observados foram corrigidos e recapturados. A última captura mobile registra largura de viewport e de documento iguais a 390 px nas rotas verificadas.

Evidências salvas localmente no diretório `evidencias-06/`, junto ao relatório do checkout principal:

- [Rodapé desktop](evidencias-06/footer-desktop.png) · [mobile](evidencias-06/footer-mobile.png)
- [Admin login desktop](evidencias-06/admin-login-desktop.png) · [mobile](evidencias-06/admin-login-mobile.png)
- [Admin overview desktop](evidencias-06/admin-overview-desktop.png) · [mobile](evidencias-06/admin-overview-mobile.png)
- [Admin itinerários desktop](evidencias-06/admin-itineraries-desktop.png) · [mobile](evidencias-06/admin-itineraries-mobile.png)
- [Creator overview desktop](evidencias-06/creator-overview-desktop.png) · [mobile](evidencias-06/creator-overview-mobile.png)
- [Creator itinerários desktop](evidencias-06/creator-itineraries-desktop.png) · [mobile](evidencias-06/creator-itineraries-mobile.png)
- [Editor desktop](evidencias-06/creator-editor-desktop.png) · [mobile](evidencias-06/creator-editor-mobile.png)
- [Perfil desktop](evidencias-06/profile-desktop.png) · [mobile](evidencias-06/profile-mobile.png)
- [Log de renderização](evidencias-06/capturas.log)

## Pendências e riscos

- O Next.js 16.4.3 local comunicou vulnerabilidade conhecida e solicitou atualização. A primeira execução do build bloqueou por dependências fora da worktree; após instalar a cópia local e repetir o build conforme a mensagem do Next.js, o build final passou com o aviso de segurança ainda presente. A atualização de dependências deve ser feita em frente separada antes de Go-Live.
- A verificação visual cobre as rotas principais acima, não todas as combinações de dados, os estados de cada modal ou ações com uma conta real. Conteúdo fornecido por usuários, identificadores legados e mensagens brutas retornadas pelo backend não foram traduzidos automaticamente. A inspeção ponta a ponta com backend local deve complementar este aceite para assegurar ausência de português em todos os estados dinâmicos.
- A validação do conteúdo jurídico dos quatro documentos é responsabilidade da frente 05. A revisão do restante da home pública também não integra este prompt.

## Arquivos alterados (39)

- `apps/site/src/app/admin/CostProofsModal.tsx`
- `apps/site/src/app/admin/ScoreBreakdownModal.tsx`
- `apps/site/src/app/admin/avaliacoes/page.tsx`
- `apps/site/src/app/admin/clientes/page.tsx`
- `apps/site/src/app/admin/configuracoes/page.tsx`
- `apps/site/src/app/admin/conversao/page.tsx`
- `apps/site/src/app/admin/financeiro/page.tsx`
- `apps/site/src/app/admin/historico/page.tsx`
- `apps/site/src/app/admin/layout.tsx`
- `apps/site/src/app/admin/login/page.tsx`
- `apps/site/src/app/admin/pacotes/page.tsx`
- `apps/site/src/app/admin/page.tsx`
- `apps/site/src/app/admin/roteiristas/page.tsx`
- `apps/site/src/app/admin/roteiros/[id]/page.tsx`
- `apps/site/src/app/admin/roteiros/page.tsx`
- `apps/site/src/app/admin/shared.tsx`
- `apps/site/src/app/dashboard/admin/login/page.tsx`
- `apps/site/src/app/dashboard/admin/page.tsx`
- `apps/site/src/app/dashboard/comentarios/page.tsx`
- `apps/site/src/app/dashboard/configuracoes/page.tsx`
- `apps/site/src/app/dashboard/layout.tsx`
- `apps/site/src/app/dashboard/pacote/[id]/page.tsx`
- `apps/site/src/app/dashboard/pacotes/page.tsx`
- `apps/site/src/app/dashboard/page.tsx`
- `apps/site/src/app/dashboard/roteiro/[id]/page.tsx`
- `apps/site/src/app/dashboard/roteiros/page.tsx`
- `apps/site/src/app/dashboard/vendas/page.tsx`
- `apps/site/src/app/globals.css`
- `apps/site/src/app/page.tsx`
- `apps/site/src/app/perfil/_components/EmptyState.tsx`
- `apps/site/src/app/perfil/carrinho/page.tsx`
- `apps/site/src/app/perfil/compras/page.tsx`
- `apps/site/src/app/perfil/favoritos/page.tsx`
- `apps/site/src/app/perfil/layout.tsx`
- `apps/site/src/app/perfil/page.tsx`
- `apps/site/src/app/perfil/virar-criador/page.tsx`
- `apps/site/src/components/BudgetSummaryCard.tsx`
- `apps/site/src/components/GlobalHeader.tsx`
- `apps/site/src/components/ItineraryPreview.tsx`
