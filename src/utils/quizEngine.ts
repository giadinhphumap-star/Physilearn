import { DifficultyLevel, ErrorCategory, Question } from '../types';

export interface QuizConfig {
  grade?: number | 'all';
  chapterId?: string | 'all';
  difficulty?: DifficultyLevel | 'all';
  count: number;
  recentQuestionIds?: string[];
  wrongQuestionIds?: string[];
  onlyWrong?: boolean;
  seed?: number;
}

export interface GeneratedQuestion {
  question: Question;
  shuffledOptions: string[];
  correctOptionValue: string;
}

export interface GradedAnswer {
  questionId: string;
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  errorCategory: ErrorCategory;
}

export interface QuizResultSummary {
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  accuracyPercent: number;
  score10: number;
  xpAwarded: number;
  graded: GradedAnswer[];
}

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createSeededRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function generatePracticeSet(
  bank: Question[],
  config: QuizConfig
): GeneratedQuestion[] {
  const rng = config.seed !== undefined ? createSeededRng(config.seed) : Math.random;
  const recentSet = new Set(config.recentQuestionIds ?? []);
  const wrongSet = new Set(config.wrongQuestionIds ?? []);

  let filtered = bank.filter((q) => {
    if (config.onlyWrong && !wrongSet.has(q.id)) return false;
    if (config.grade && config.grade !== 'all' && q.grade !== config.grade) return false;
    if (config.chapterId && config.chapterId !== 'all' && q.chapterId !== config.chapterId) return false;
    if (config.difficulty && config.difficulty !== 'all' && q.difficulty !== config.difficulty) return false;
    return true;
  });

  // Prioritize questions not in recentSet when bank has enough items
  const freshPool = filtered.filter((q) => !recentSet.has(q.id));
  const recentPool = filtered.filter((q) => recentSet.has(q.id));

  const shuffledFresh = shuffleArray(freshPool, rng);
  const shuffledRecent = shuffleArray(recentPool, rng);

  const combined = [...shuffledFresh, ...shuffledRecent].slice(0, Math.max(1, config.count));

  return combined.map((q) => {
    // Only shuffle options for MCQ (keep TF ordered Đúng/Sai or shuffle safely if options > 2)
    const shouldShuffleOptions = q.type === 'mcq' && q.options.length > 2;
    const shuffledOptions = shouldShuffleOptions ? shuffleArray(q.options, rng) : [...q.options];
    return {
      question: q,
      shuffledOptions,
      correctOptionValue: q.correctAnswer,
    };
  });
}

export function normalizeShortAnswer(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/,/g, '.')
    .replace(/\s+/g, ' ');
}

export function gradeQuizAttempt(
  items: GeneratedQuestion[],
  answers: Record<string, string>,
  mode: 'practice' | 'exam' | 'wrong_review'
): QuizResultSummary {
  let correctCount = 0;
  const graded: GradedAnswer[] = items.map((item) => {
    const q = item.question;
    const rawSelected = answers[q.id] ?? '';
    let isCorrect = false;

    if (q.type === 'short') {
      isCorrect =
        rawSelected.trim().length > 0 &&
        normalizeShortAnswer(rawSelected) === normalizeShortAnswer(q.correctAnswer);
    } else {
      isCorrect = rawSelected === q.correctAnswer;
    }

    if (isCorrect) correctCount += 1;

    // Only assign error category when explicitly known on the question or leave unclassified
    const errorCategory: ErrorCategory = isCorrect
      ? 'unclassified'
      : q.defaultErrorCategory ?? 'unclassified';

    return {
      questionId: q.id,
      selectedAnswer: rawSelected,
      correctAnswer: q.correctAnswer,
      isCorrect,
      errorCategory,
    };
  });

  const total = items.length;
  const wrongCount = total - correctCount;
  const accuracyPercent = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const score10 = total > 0 ? Math.round((correctCount / total) * 100) / 10 : 0;

  // XP awarded based on real correct answers & mode, capped cleanly
  const basePerCorrect = mode === 'exam' ? 12 : mode === 'wrong_review' ? 15 : 10;
  const completionBonus = total >= 5 && correctCount > 0 ? 10 : 0;
  const xpAwarded = correctCount * basePerCorrect + completionBonus;

  return {
    totalQuestions: total,
    correctCount,
    wrongCount,
    accuracyPercent,
    score10,
    xpAwarded,
    graded,
  };
}

export function computeLevelFromXp(xp: number): { level: number; currentXp: number; nextLevelXp: number } {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(safeXp / 250) + 1;
  const currentXp = safeXp % 250;
  const nextLevelXp = 250;
  return { level, currentXp, nextLevelXp };
}
