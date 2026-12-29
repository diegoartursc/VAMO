# Verificação de segurança pré-lançamento (29/12/2026)

- **Escopo:** integração do sprint (`2855e6f`) + atualização do Next.js (PR 65) + notificações, resposta do criador e aceite dos termos (PR 66, com a correção do iPhone `1cddefa`) + correções desta auditoria.
- **Branch:** `claude/sprint1-09-reaudit`. Nada foi integrado nem publicado.
- **Parecer:** **aprovado no código local**, com as correções abaixo. **Ainda não liberado para produção:** faltam a homologação e os pré-requisitos das seções 2 e 3.
- **Independência:** quem auditou também corrigiu, por pedido do Diego ("corrige tudo antes de publicar"). As correções foram provadas por teste, mas não tiveram um segundo revisor.

## 1. Código local

### Provas executadas
| Verificação | Resultado |
|---|---|
| `tsc --noEmit` backend, site e mobile | 0 erros |
| Testes automatizados | 521 de 521 (shared 61, backend 225, mobile 235) |
| `build:site` e `build:mobile` | passaram |
| PostgreSQL 17.10 descartável | 23 migrations em banco limpo, sem diferença para o `schema.prisma`, 10 invariantes aprovadas, cluster removido |
| `npm audit --omit=dev` backend e site | 0 alertas |
| `npm audit --omit=dev` monorepo | 19 (0 críticos, 8 altos, 11 moderados); antes 23, com 1 crítico |

Evidências: `docs/security/evidencias-2026-12-29/`. O roteiro de PostgreSQL de 07/11 termina com código 1 porque afirma o defeito antigo (R-01) e encontra o valor corrigido; por isso há um roteiro novo, que afirma o comportamento seguro.

### Achados corrigidos
| # | Gravidade | Achado | Correção |
|---|---|---|---|
| N-01 | Alta | A migration que cria `currency_rates` não ligava RLS, ao contrário das demais tabelas | Migration `20261229210000` (aditiva) e teste que exige RLS em toda tabela nova |
| N-02 | Alta | Cadastro do site (`/cadastro`) não enviava o aceite dos termos: o servidor recusava todo cadastro | Caixa de aceite com links e envio de `acceptTerms` |
| N-03 | Alta (jurídico) | Páginas do site com depoimentos inventados, "5.000 viajantes", "85% de comissão", suporte 24h e links para apps e página de status que não são da VAMO | Removidos ou trocados por fatos; comissão lida da fonte única |
| N-04 | Média | Aceite dos termos só era cobrado na tela: a API vendia sem ele | `checkout-session` responde 403 `TERMS_ACCEPTANCE_REQUIRED` |
| N-05 | Média | App antigo com termos mais novos no servidor prenderia a pessoa na tela de aceite | Comparação de versão (`needsLegalReaccept`) |
| N-06 | Média | Roteiro podia ser esvaziado entre a conferência e a aprovação | Aprovação condicionada ao `updatedAt` lido; senão 409 |
| N-07 | Baixa | Avaliação ou resposta enviada duas vezes ao mesmo tempo dava erro 500 | 409 |
| N-08 | Baixa | Limpeza de documentos só reconhecia produção por nome de host | Fecha por padrão: apaga apenas em banco local |
| N-09 | Baixa | Dependências vulneráveis com correção compatível | Só o lockfile mudou |
| N-10 | Baixa | Português residual e telas de entrada do site quebradas no celular | Traduzido; layout de celular corrigido |

### Achados anteriores (R-01 a R-13)
- Provados no PostgreSQL 17: R-01, R-02, R-03, R-06 e R-09.
- Conferidos por leitura do código: R-10, R-11 e R-12.
- Corrigidos em 07/11 e não reexaminados um a um; a suíte completa continua passando: R-04, R-05, R-07, R-08 e R-13.

### Código novo atacado
Sem defeito encontrado em: acesso cruzado às notificações, dono da resposta à avaliação, HTML nos e-mails, módulo vazio na aprovação, versão dos termos vinda do servidor, Zod 4 e placeholders nos textos legais.

### Riscos aceitos por enquanto
- Os 19 alertas restantes vêm do Expo/React Native. `tar`, `glob`, `image-size`, `postcss` e `@expo/*` são ferramentas de build. `query-string` e `decode-uri-component` (via `expo-router`) entram no app; o efeito descrito é travar o próprio navegador de quem abre um link malformado. A correção exige trocar a versão do Expo ou ainda não existe.
- `/agencia/*` e `/criador/*` do site são telas legadas, com dados de exemplo e em português. O link público agora leva ao `/dashboard`, já traduzido. Remover as rotas depende do Diego.

## 2. Homologação (falta fazer)
- Compra real de ponta a ponta, com reembolso, usando esta versão.
- App em iPhone real: a correção dos avisos só tem teste de contrato, sem aparelho nem simulador.
- App Android atual com o servidor novo.
- Telas com sessão real. A inspeção visual usou API simulada e não cobriu todos os estados.

## 3. Pré-requisitos de produção
Consulta de 29/12/2026, somente leitura: última migration aplicada `20261106120000`; nenhuma duplicada em avaliações, respostas de avaliação ou respostas de perguntas.

1. Repetir a consulta de duplicadas no dia. Com duplicada, a migration falha e a versão antiga continua no ar.
2. Backup antes do deploy.
3. **Servidor antes do app.** Na ordem inversa, quem está logado fica preso no aceite dos termos.
4. Conferir RLS de `currency_rates` depois do deploy.
5. Decidir sobre `docs/security/sql/revoke-anon-grants.sql` (segunda trava; não aplicado).
6. Eventos `refund.updated` e `refund.failed` no webhook Stripe LIVE.
7. Render: Health Check Path e `TRUST_PROXY_HOPS=2`.
8. Supabase Pro com teste de restauração, 2FA nas contas, repositório privado, domínio de e-mail, Sentry, revisão de advogado e contador.
