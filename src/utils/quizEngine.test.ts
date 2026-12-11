import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLevelFromXp, generatePracticeSet, gradeQuizAttempt } from './quizEngine';
import { Question } from '../types';

const sampleBank: Question[] = [
  {
    id: 'q1',
    grade: 11,
    chapterId: 'ch11_1',
    type: 'mcq',
    difficulty: 1,
    stemVi: 'Chu kỳ con lắc lò xo là gì?',
    options: ['2π√(m/k)', '2π√(k/m)', '√(m/k)', '2π√(l/g)'],
    correctAnswer: '2π√(m/k)',
    explanationVi: 'T = 2π√(m/k)',
    formulaIds: ['f_spring_period'],
    defaultErrorCategory: 'formula',
  },
  {
    id: 'q2',
    grade: 10,
    chapterId: 'ch10_2',
    type: 'short',
    difficulty: 2,
    stemVi: 'Tính gia tốc khi F = 10 N, m = 2 kg.',
    options: [],
    correctAnswer: '5',
    explanationVi: 'a = F/m = 5 m/s²',
    formulaIds: ['f_newton_2'],
    defaultErrorCategory: 'calculation',
  },
  {
    id: 'q3',
    grade: 12,
    chapterId: 'ch12_1',
    type: 'tf',
    difficulty: 1,
    stemVi: 'Nhiệt tự truyền từ vật nóng sang vật lạnh.',
    options: ['Đúng', 'Sai'],
    correctAnswer: 'Đúng',
    explanationVi: 'Đúng theo nguyên lý truyền nhiệt.',
    formulaIds: ['f_heat_q'],
  },
];

test('generatePracticeSet produces non-duplicate items and filters by grade', () => {
  const set = generatePracticeSet(sampleBank, { grade: 11, count: 5, seed: 42 });
  assert.equal(set.length, 1);
  assert.equal(set[0].question.id, 'q1');
});

test('gradeQuizAttempt grades MCQ, short answer, and TF accurately', () => {
  const set = generatePracticeSet(sampleBank, { count: 3, seed: 7 });
  const result = gradeQuizAttempt(
    set,
    { q1: '2π√(m/k)', q2: '5', q3: 'Sai' },
    'practice'
  );
  assert.equal(result.totalQuestions, 3);
  assert.equal(result.correctCount, 2);
  assert.equal(result.wrongCount, 1);
  assert.equal(result.accuracyPercent, 67);
  assert.ok(result.xpAwarded > 0);
});

test('computeLevelFromXp advances level every 250 XP', () => {
  assert.deepEqual(computeLevelFromXp(0), { level: 1, currentXp: 0, nextLevelXp: 250 });
  assert.deepEqual(computeLevelFromXp(260), { level: 2, currentXp: 10, nextLevelXp: 250 });
});
