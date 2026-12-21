/**
 * Quiz "Not sure where to go?": transforma as respostas em categorias e coloca
 * na frente os roteiros que batem com mais respostas. Só reorganiza a lista:
 * com um catálogo pequeno, filtrar deixaria a pessoa sem nenhum resultado.
 */
import { itineraryMatchesCategory } from './searchUtils';

export const QUIZ_CATEGORIES: Record<string, string[]> = {
    aventura: ['aventura', 'mochilao', 'natureza'],
    conforto: ['relax', 'praia'],
    gastronomia: ['gastronomia', 'cultura', 'historico'],
    experiencias: ['natureza', 'praia', 'aventura'],
    casal: ['romantico'],
    familia: ['familia'],
};

export function parseQuizAnswers(param?: string | string[] | null): string[] {
    const raw = Array.isArray(param) ? param[0] : param;
    return (raw ?? '').split(',').filter((answer) => answer in QUIZ_CATEGORIES);
}

/** Quantas respostas o roteiro atende. */
export function quizScore(itinerary: any, answers: string[]): number {
    return answers.filter((answer) => itineraryMatchesCategory(itinerary, QUIZ_CATEGORIES[answer])).length;
}

/** Ordenação estável: empates mantêm a ordem original da lista. */
export function sortByQuiz<T>(itineraries: T[], answers: string[]): T[] {
    if (answers.length === 0) return itineraries;
    return itineraries
        .map((itinerary, index) => ({ itinerary, index, score: quizScore(itinerary, answers) }))
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .map(({ itinerary }) => itinerary);
}
