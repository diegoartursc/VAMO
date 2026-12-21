import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuizAnswers, quizScore, sortByQuiz } from './quizMatch';

const beach = { id: 'beach', categories: ['praia', 'romantico'] };
const hike = { id: 'hike', categories: ['aventura', 'natureza'] };
const food = { id: 'food', categories: ['gastronomia'] };

test('respostas do quiz mudam a ordem dos roteiros', () => {
    const list = [food, beach, hike];
    assert.equal(sortByQuiz(list, ['aventura', 'experiencias', 'familia'])[0].id, 'hike');
    assert.equal(sortByQuiz(list, ['conforto', 'experiencias', 'casal'])[0].id, 'beach');
});

test('nunca esconde roteiros e mantém a ordem nos empates', () => {
    const sorted = sortByQuiz([food, beach, hike], ['familia']);
    assert.deepEqual(sorted.map((i) => i.id), ['food', 'beach', 'hike']);
});

test('conta uma vez por resposta e ignora valores desconhecidos', () => {
    assert.equal(quizScore(beach, ['conforto', 'experiencias', 'casal']), 3);
    assert.deepEqual(parseQuizAnswers('casal,xyz,aventura'), ['casal', 'aventura']);
    assert.deepEqual(parseQuizAnswers(undefined), []);
});
