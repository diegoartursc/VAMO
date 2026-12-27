# Dossiê para advogado e contador nos EUA — VAMO

> Preparado em 26/12/2026. Serve para levar **perguntas fechadas** aos profissionais; não é parecer jurídico nem tributário.
> Textos em revisão: `packages/shared/legal/index.ts` (versão `2026-12-26`): Terms, Privacy, Refunds e Creator Terms.
> Marcação: **[F]** fato conferido no código ou em fonte indicada · **[H]** hipótese a confirmar pelo profissional.

## 1. Resumo do negócio (enviar aos dois)

| Item | Situação |
| :--- | :--- |
| Empresa | **Araujos Business LLC**, formada em **Wyoming** em 07/12/2026 (estado confirmado pelo Diego em 26/12/2026) |
| Endereço | 8200 NW 41st Street, 2nd Floor, Doral, FL 33166. A Flórida é o endereço, não o estado de formação |
| Contato | contact@vamotrips.com |
| Produto | Marketplace de roteiros de viagem **digitais**, escritos por viajantes ("Creators") e vendidos a outros viajantes. Não vende voo, hotel nem passeio |
| Mercado | Consumidores nos EUA, preços em USD, site e app Android; só maiores de 18 anos |
| Dinheiro **[F]** | O comprador paga à VAMO pela Stripe (só cartão). A VAMO fica com 20%, paga a taxa da Stripe e transfere 80% ao Creator 7 dias depois (Stripe Connect Express, *separate charges and transfers*) |
| Reembolso **[F]** | 7 dias se o conteúdo não foi aberto; também por divergência do anúncio, defeito, cobrança duplicada ou roteiro indisponível |
| Estágio | Pré-lançamento, sem vendas registradas na última conferência (20/12/2026) |

**Documentos a anexar:** Articles of Organization, Operating Agreement (se houver), carta do EIN, contrato do endereço de Doral, quadro de sócios com percentual, nacionalidade e residência fiscal, e os quatro textos legais. Envie por canal seguro; não coloque esses documentos no repositório.

## 2. Perguntas para o advogado

### 2.1 Wyoming, Flórida e foro
1. A LLC é de Wyoming e usa endereço em Doral. Ela precisa de *certificate of authority* na Flórida? O que muda se o endereço for só escritório virtual?
   - Contexto **[F]**: sem o certificado, quando ele é exigido, a empresa não pode processar em tribunal da Flórida e deve taxas atrasadas mais multa civil de US$ 500 a US$ 1.000 por ano ([Fla. Stat. 605.0904](https://flsenate.gov/Laws/Statutes/2025/605.0904)).
2. Os Termos usam lei e tribunais de **Wyoming**. Mantemos, ou é melhor lei e foro da **Flórida**? Qual opção resiste melhor contra consumidores de outros estados?
3. Vale incluir **arbitragem individual com renúncia a ação coletiva**? Hoje **não há** essa cláusula. Se sim: qual câmara, quem paga as custas, exceção para *small claims*, prazo de *opt-out* e como registrar o aceite?
4. O teto de responsabilidade (o maior entre o valor pago em 12 meses e US$ 100) e a isenção sobre riscos da viagem são válidos nos principais estados?

### 2.2 Papel da VAMO na venda
5. A VAMO é **vendedora**, **agente do Creator** ou intermediária? Os Termos dizem apenas que ela recebe o pagamento, retém a comissão e paga o Creator. Precisamos de cláusula de *agent of the payee*?
6. O fluxo de receber e segurar 80% por 7 dias, dentro da Stripe, cria risco de *money transmission* em algum estado?
7. A cláusula que permite descontar do Creator, em vendas futuras, um valor já repassado e depois estornado está adequada?
8. Ganhos de um Creator que não pode receber ficam registrados sem prazo. Quando isso vira *unclaimed property* e em qual estado?

### 2.3 Privacidade (CCPA/CPRA e outros estados)
9. Confirmar **[H]** que a VAMO ainda **não** é "business" sob a CCPA. Limites a partir de 01/01/2027: receita anual acima de US$ 28.488.750, ou dados de 100 mil ou mais consumidores/domicílios da Califórnia, ou 50% da receita com venda/compartilhamento de dados ([Stinson](https://www.stinson.com/newsroom-publications-ccpa-raises-revenue-thresholds-and-penalties)).
10. A política já promete voluntariamente os direitos da CCPA. Mantemos a promessa ou reduzimos o texto? Prometer e não cumprir pode ser prática enganosa.
11. A exclusão apaga o perfil e mantém a venda sem nome nem e-mail no nosso banco; a Stripe guarda os próprios registros. O texto está suficiente? Por quantos anos devemos manter as vendas?
12. A conta de Creator só é excluída pelo suporte, após encerrar vendas e ganhos. Isso é aceitável, inclusive para a regra de exclusão das lojas de apps?
13. Pessoas da equipe acessam os dados de fora dos EUA. A frase da seção 10 da Privacy Policy basta? Precisamos citar o Brasil e avaliar a LGPD?

### 2.4 Reembolso de produto digital
14. Recusar reembolso por arrependimento depois de aberto o conteúdo é válido em todos os estados? Que aviso precisa aparecer **antes** do pagamento?
15. O sistema **não registra** se o comprador abriu o roteiro **[F]**. Como sustentar a recusa sem essa prova? A alternativa simples é reembolsar qualquer pedido feito em 7 dias.
16. Precisamos de prazo máximo para reclamar de divergência ou defeito? Hoje não há.

### 2.5 Avaliações e publicidade (FTC)
17. As regras de avaliação da seção 8 dos Termos atendem à [Consumer Reviews and Testimonials Rule](https://www.ftc.gov/business-guidance/resources/consumer-reviews-testimonials-rule-questions-answers) (16 CFR 465)? Ela trata de avaliações falsas ou compradas, de pessoas ligadas à empresa sem aviso e de supressão.
18. Podemos dar roteiro grátis em troca de avaliação honesta? Que aviso é necessário? O texto atual proíbe benefício em troca de avaliação **positiva ou negativa**.
19. As frases "real travelers", "actually took the trip" e "lifetime access" exigem que tipo de prova ou ressalva?
20. O aviso exigido do Creator sobre cortesias e patrocínios está adequado às regras de *endorsement*?

### 2.6 Direitos autorais
21. Devemos registrar um **agente DMCA**? Contexto **[F]**: o registro é condição da proteção da seção 512, custa US$ 6 e vence em 3 anos ([Copyright Office](https://www.copyright.gov/dmca-directory/faq.html)). Hoje os Termos só têm um e-mail. Depois do registro, a cláusula 11 precisa mudar?

### 2.7 Google Play nos EUA
22. O app vende conteúdo digital com Stripe. Qual programa se aplica: [Alternative billing](https://support.google.com/googleplay/android-developer/answer/16497028?hl=en) (pagamento dentro do app), [External content links](https://support.google.com/googleplay/android-developer/answer/16470497?hl=en) (link para fora) ou os dois? "External Offers" é o nome usado nos nossos documentos; confirmar o nome atual no Console.
    - Contexto **[F]**: inscrição obrigatória para usar um deles nos EUA; no *alternative billing*, cada transação deve ser informada por API em até 24 horas; relatório e taxas valem desde 01/10/2026; taxa de 10% no primeiro US$ 1 milhão anual. O app ainda não tem essa integração.
    - As regras dependem do processo Epic v. Google e podem mudar ([página do Google](https://support.google.com/googleplay/android-developer/answer/15582165?hl=en)).
23. Os Termos precisam de cláusula própria para compras feitas dentro do app Android?

### 2.8 Aceite dos termos
24. O cadastro grava data e versão aceitas. Para contas antigas, o app vai pedir novo aceite (Prompt 08). Um botão "I agree" com links basta? Que mudanças exigem novo aceite?

## 3. Perguntas para o contador

### 3.1 A LLC e os sócios no Brasil
1. A LLC tem um ou mais sócios? Como a Receita americana a classifica: *disregarded entity*, *partnership* ou *corporation*? Vale optar por outra classificação?
2. Se houver **um único dono estrangeiro**: confirmar Form **5472** com **1120 pro forma**, prazo e se os aportes contam. Contexto **[F]**: a multa por não entregar é de US$ 25.000 ([IRS](https://www.irs.gov/instructions/i5472)).
3. Se houver **mais de um sócio** **[H]**: Form 1065, K-1 e retenção sobre sócio estrangeiro (Forms 8804/8805) se aplicam?
4. A renda da LLC é *effectively connected* com os EUA se o trabalho é feito no Brasil? O endereço em Doral altera isso?
5. Quais declarações vencem por 2026, já que a LLC foi formada em 07/12/2026, mesmo sem receita?
6. Quais são o relatório anual de Wyoming e as obrigações na Flórida, com valores e datas?
7. No Brasil (perguntar a contador brasileiro): como cada sócio declara a participação e os lucros da LLC, e quais regras de entidade controlada no exterior e de declaração de capitais valem? Brasil e EUA não têm tratado amplo contra dupla tributação em vigor **[H]**: como compensar imposto pago?

### 3.2 Sales tax
8. Em quais estados um roteiro digital (texto, fotos, PDF, acesso online) é tributável?
9. A VAMO é *marketplace facilitator* e precisa recolher pelo total da venda? Em quais estados e a partir de que limite?
   - Contexto **[F]**: na Flórida, a regra de marketplace é escrita para *tangible personal property* e fala em mais de US$ 100 mil de vendas remotas tributáveis no ano anterior ([Rule 12A-1.103](https://www.law.cornell.edu/regulations/florida/Fla-Admin-Code-Ann-R-12A-1-103)). Confirmar que o roteiro digital fica fora.
10. Ligamos o **Stripe Tax** já, só para monitorar limites, ou esperamos? Hoje o checkout **não calcula imposto** **[F]**.
11. Se houver imposto, os 20% e 80% incidem sobre o preço sem imposto?

### 3.3 Formulários dos Creators (W-9 e 1099)
12. Quem emite o 1099? Contexto **[F]**: a Stripe só emite 1099-K quando ela controla o preço ou a conta conectada paga as taxas dela; nos demais casos a responsabilidade é da plataforma ([Stripe](https://docs.stripe.com/connect/tax-reporting)). Como a VAMO paga as taxas, **a obrigação tende a ser da VAMO** **[H]**.
13. O formulário certo é **1099-K**, **1099-NEC** ou **1099-MISC** (royalties)?

    | Formulário | Limite federal para 2026, segundo a Stripe |
    | :--- | :--- |
    | 1099-K | mais de US$ 20.000 **e** mais de 200 transações |
    | 1099-NEC | US$ 2.000 ou mais |
    | 1099-MISC | US$ 2.000 ou mais; royalties a partir de US$ 10 |

    A diferença importa: se os 80% forem *royalties*, quase todo Creator americano receberia formulário.
14. Algum estado tem limite menor?
15. O cadastro da Stripe coleta os dados necessários ou precisamos pedir o W-9 à parte? Quando aplicar *backup withholding*?

### 3.4 Creators fora dos EUA
16. Pagamento a brasileiro que escreve no Brasil é serviço prestado no exterior, *royalty* de fonte americana ou venda? Isso define se há **retenção de 30%**, W-8BEN e Form 1042-S.
17. Como guardar o W-8BEN e por quanto tempo ele vale?
18. Que caminho usar para pagar no Brasil? Contexto **[F]**: a lista de países do repasse internacional comum da Stripe Connect **não inclui o Brasil** ([Stripe](https://docs.stripe.com/connect/cross-border-payouts)). Hoje o código cria toda conta no país da plataforma, sem perguntar o país do Creator.

## 4. O que pedir de volta

- **Advogado:** os quatro textos com alterações marcadas, resposta sobre lei e foro, parecer curto sobre registro na Flórida e sobre arbitragem.
- **Contador:** calendário de obrigações da LLC em 2027, decisão sobre 1099 e W-8BEN, lista de estados com sales tax e orientação sobre Stripe Tax.
- **Dos dois:** proposta de honorários fechada e o que **bloqueia o lançamento** versus o que pode esperar as primeiras vendas.

## 5. Prioridade sugerida antes da primeira venda

1. Classificação da LLC, sócios e obrigações de 2026.
2. Registro na Flórida, lei e foro.
3. Quem emite 1099 e como pagar Creators no Brasil.
4. Política de reembolso e aviso antes do pagamento.
5. Programa do Google Play, se o Android for lançado junto.
6. Agente DMCA.
