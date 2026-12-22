/**
 * Trava a hierarquia de seções da tela de Detalhes do Roteiro.
 *
 * A ordem foi redesenhada para seguir uma jornada de decisão de compra
 * (entender → desejar → confiar → comprar → tangibilizar → aprofundar →
 * confirmar → objeções) em vez da ordem antiga, que jogava preço e criador
 * antes do usuário sequer entender que viagem é aquela. Este teste não
 * valida comportamento — só a posição relativa das seções no JSX, para que
 * uma futura edição não devolva preço/reviews pro topo por descuido.
 *
 *   npx tsx --test apps/mobile/src/utils/itineraryDetailSectionOrder.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const arquivo = 'apps/mobile/app/(tabs)/itinerary/[id].tsx';
const src = readFileSync(join(raiz, arquivo), 'utf8');

const montagem = '<Gallery photos={photos}';

/** Marcadores de cada seção dentro de um bloco, na ordem esperada. */
const BLOCOS = {
    introduction: [
        ['Lugar', '<Head title={place}'],
        ['Título', '{itinerary.title}</T>'],
        ['Avaliação e roteiro interativo', 'Interactive itinerary'],
        ['Descrição', '{lead}</P>'],
        ['Criador', 'title={creatorName}'],
        ['Reputação do criador', '{creatorReputation.label}'],
        ['Destaques', '<H3>Highlights</H3>'],
        ['Fotos e vídeos', 'photos and videos'],
        ['Resumo da experiência', '<H3>Experience summary</H3>'],
        ['Para quem é', 'title="Who this itinerary is for"'],
        ['Por que comprar', 'title="Why buy this itinerary?"'],
    ],
    purchase: [
        ['Preço total', 'formatMoney(price, itinerary.currency)'],
        ['Comprar', 'label="Buy now"'],
        ['Carrinho', "'Add to cart'"],
        ['Verificação', 'title="How verification works"'],
        ['Compartilhar', "'Share this itinerary'"],
    ],
    details: [
        ['O que você vai receber', "<H3>What you'll get</H3>"],
        ['Benefícios', '<PurchaseBenefits />'],
        ['Prévia do que vai desbloquear', "<H3>Preview of what you'll unlock</H3>"],
        ['Central de viagem', '<InteractiveExperienceSection />'],
        ['Referência de custos', '<TravelCostSummarySection'],
        ['Avaliações', '<PremiumReviewsSection'],
        ['Como você vai receber', 'title="How you\'ll receive it"'],
        ['Antes de comprar', 'title="Before you buy"'],
        ['Perguntas', '<FAQSection'],
    ],
} as const;

const trecho = (nome: string) => {
    const inicio = src.indexOf(`    const ${nome} = (`);
    assert.ok(inicio > 0, `bloco "${nome}" não encontrado`);
    return src.slice(inicio, src.indexOf('\n    );\n', inicio));
};

for (const [bloco, secoes] of Object.entries(BLOCOS)) {
    test(`${bloco}: nenhuma informação sumiu e a ordem se mantém`, () => {
        const codigo = trecho(bloco);
        let anterior = -1;
        for (const [nome, marcador] of secoes) {
            const posicao = codigo.indexOf(marcador);
            assert.ok(posicao >= 0, `"${nome}" sumiu da página`);
            assert.ok(posicao > anterior, `"${nome}" apareceu fora de ordem`);
            anterior = posicao;
        }
    });
}

test('no celular: apresentação, depois o preço, depois os detalhes', () => {
    const jsx = src.slice(src.indexOf(montagem));
    assert.ok(/\{introduction\}[\s\S]{0,80}\{purchase\}[\s\S]{0,40}\{details\}/.test(jsx));
});
