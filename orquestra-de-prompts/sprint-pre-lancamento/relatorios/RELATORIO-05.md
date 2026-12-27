# RELATORIO-05 — Revisão legal EUA, guia de repasse e dossiê

- **Data:** 26/12/2026 (horário de Brasília)
- **Branch:** `claude/sprint1-05-legal-us-llc`, a partir de `origin/integracao/sprint-pre-lancamento` @ `01c07e4`
- **Commit do conteúdo:** `b038ae0` (este relatório vai no commit seguinte)
- **Nova `LEGAL_VERSION`:** `2026-12-26` · `LEGAL_LAST_UPDATED`: December 26, 2026
- **Placeholders `[...]` nos textos legais:** zero (conferido por script nos 4 documentos)
- **Merge / publicação:** nenhum. Sem PR.
- **Status:** concluído. Continua sendo rascunho até a revisão de advogado e contador.

## Divergência do prompt: Wyoming, não Flórida

O prompt trata a empresa como "LLC Florida". O Diego confirmou em 26/12/2026 que a **Araujos Business LLC é de Wyoming, com sede em Doral, Flórida**. Os termos seguem Wyoming (formação, lei e foro).
O campo novo `LEGAL_COMPANY.formationState` separa o estado de formação da lei do contrato (`state`): se o advogado escolher a lei da Flórida, muda só `state`.

Os placeholders já tinham sido preenchidos na `main` antes deste prompt (`61c95e8`). Os commits `1361ba09` e `abb89588` só existem no Mac e **não foram lidos**; razão social, endereço e e-mail são os que já estavam na `main`. O documento de registro também não foi aberto nesta execução.

## Arquivos alterados

| Arquivo | O que mudou |
| :--- | :--- |
| `packages/shared/legal/index.ts` | Os 4 textos (detalhe abaixo); comissão e prazo passam a vir de `commission.ts` |
| `apps/mobile/app/how-you-get-paid.tsx` | Estorno após repasse, disputa, países, W-9/W-8BEN, 1099 e aviso de que não é consultoria |
| `apps/mobile/app/help/index.tsx` | Mesmos pontos, mais "How do I delete my account?" e "When can I get a refund?" |
| `docs/DOSSIE-ADVOGADO-CONTADOR-EUA.md` | Novo: 24 perguntas para o advogado e 18 para o contador |

**Terms:** identifica a LLC; explica quem recebe o pagamento; regras de avaliação (FTC); exclusão pelo app; aviso prévio de mudanças.
**Privacy:** inclui a medição de visitas da Vercel, que não era citada; descreve o que a exclusão apaga e mantém; categorias da CCPA; recurso contra recusa; acesso aos dados de fora dos EUA.
**Refunds:** roteiro indisponível, reembolso parcial e seção sobre disputa no banco.
**Creators:** retenção de 7 dias, reversão, seção de impostos, Creators fora dos EUA e aviso de cortesias.

## Correções de afirmações que o código desmente

1. O app dizia que um reembolso "never takes back money that was already paid out". O código reverte repasses já feitos.
2. A política dizia que avaliações mostram o nome abreviado. A página pública devolve o **nome completo**, também nas perguntas. O texto agora diz a verdade.
3. O app indicava a Stripe como emissora do 1099. Pela documentação dela, quando a plataforma paga as taxas, a responsabilidade é da plataforma.

## Pendências de código (fora dos arquivos permitidos)

| Achado | Onde | Sugestão |
| :--- | :--- | :--- |
| **Creator fora dos EUA pode não conseguir receber.** A conta Stripe é criada sem país, então assume o da plataforma. O Brasil não está na lista de repasse internacional comum | `apps/backend/src/routes/creators.ts` (onboarding-link) | Decidir a forma de pagamento antes de recrutar Creators no Brasil |
| Nome completo público em avaliações e perguntas | `reviews.ts`, `questions.ts`, `itineraries.ts` | Reusar `buyerDisplayName` e depois ajustar a política |
| Não há registro de que o comprador abriu o roteiro, condição da regra de 7 dias | fluxo de roteiro comprado | Gravar a primeira abertura ou reembolsar todo pedido em 7 dias |
| Desconto de estorno em ganhos futuros está nos termos, mas não é automático | `paymentEvents.ts` | Tratar à mão via `needs_attention` |
| Google Play exige inscrição e envio das transações por API | app Android | Decidir antes de publicar na loja |

## Verificações

| Verificação | Resultado |
| :--- | :--- |
| Testes `packages/shared` | 55 de 55 |
| Testes do backend (sem banco nem rede) | 233 de 233 |
| Testes do mobile | 179 de 179 |
| `tsc --noEmit` no site | sem erros |
| `tsc --noEmit` no mobile | 1 erro que já existia, em `VamoButton.tsx` (Prompt 04) |
| Numeração das seções e textos sem `undefined` | ok |
| Conferência visual das telas | **não feita**; a mudança é só de texto |

## Para os próximos prompts

- **Prompt 08:** usar `LEGAL_VERSION = "2026-12-26"` no novo aceite. Os Termos já preveem o pedido de aceite e o **aviso prévio** de mudança relevante.
- **Ao publicar:** se a data mudar, atualizar `LEGAL_VERSION` e `LEGAL_LAST_UPDATED` juntas.
- **Prompt 11:** trocar "LLC Florida" por "LLC de Wyoming, sede na Flórida" no prompt master.

## Pendências externas

- **Advogado:** registro na Flórida, lei e foro, arbitragem, reembolso digital, papel da VAMO na venda, agente DMCA e Google Play.
- **Contador:** classificação da LLC e sócios, Form 5472, sales tax, quem emite 1099, retenção e pagamento a Creators no exterior.
