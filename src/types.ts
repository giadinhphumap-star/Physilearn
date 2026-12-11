export type UserRole = 'student' | 'editor' | 'admin';
export type GradeLevel = 10 | 11 | 12;
export type TextbookSeries = 'kntt' | 'ctst' | 'cd';
export type AppLanguage = 'vi' | 'en';
export type AppTheme = 'light' | 'dark';

export type NavSection =
  | 'dashboard'
  | 'courses'
  | 'formulas'
  | 'lab2d'
  | 'ai_tutor'
  | 'ai_vision'
  | 'videos'
  | 'exercises'
  | 'exam'
  | 'analytics'
  | 'documents'
  | 'admin'
  | 'settings';

export interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  grade: GradeLevel;
  avatarUrl: string;
  xp: number;
  level: number;
  streakDays: number;
  lastActiveDate: string | null;
  createdAt: string;
}

export interface UserSettings {
  theme: AppTheme;
  language: AppLanguage;
  textbook: TextbookSeries;
  soundEnabled: boolean;
  bgmEnabled: boolean;
  soundVolume: number;
  introEnabled: boolean;
}

export interface Chapter {
  id: string;
  grade: GradeLevel;
  titleVi: string;
  titleEn: string;
  orderIndex: number;
}

export interface LessonImage {
  id: number;
  lessonId: string;
  url: string;
  caption: string;
  description: string;
  category: 'illustration' | 'mindmap' | 'graph' | 'experiment' | 'apparatus';
  position: 'top' | 'middle' | 'bottom';
  orderIndex: number;
}

export interface LessonExample {
  title: string;
  problem: string;
  solutionSteps: string[];
  answer: string;
}

export interface LessonExercise {
  prompt: string;
  hint: string;
  answer: string;
}

export interface LessonQuizItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Lesson {
  id: string;
  chapterId: string;
  grade: GradeLevel;
  titleVi: string;
  titleEn: string;
  textbooks: TextbookSeries[];
  objectivesVi: string[];
  coreKnowledgeVi: string;
  definitionsVi: string[];
  lawsVi: string[];
  formulaIds: string[];
  physicsNatureVi: string;
  graphDescriptionVi: string;
  examples: LessonExample[];
  exercises: LessonExercise[];
  quiz: LessonQuizItem[];
  summaryVi: string;
  orderIndex: number;
  images?: LessonImage[];
}

export interface FormulaVariable {
  symbol: string;
  nameVi: string;
  unit: string;
}

export interface Formula {
  id: string;
  grade: GradeLevel;
  chapterId: string;
  topicVi: string;
  nameVi: string;
  nameEn: string;
  latex: string;
  meaningVi: string;
  variables: FormulaVariable[];
  siUnitsVi: string;
  conditionsVi: string;
  specialCasesVi: string;
  transformations: string[];
  exampleVi: string;
  commonErrorsVi: string;
  memoryTipVi: string;
  relatedIds: string[];
  tier: 'core' | 'advanced' | 'extension';
  textbooks: TextbookSeries[];
  verificationStatus: 'verified' | 'pending_review';
  calculatorId?: string;
}

export interface ProblemType {
  id: string;
  grade: GradeLevel;
  chapterId: string;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  recognitionSignsVi: string[];
  keyKnowledgeVi: string[];
  formulaIds: string[];
  solvingMethodVi: string;
  stepsVi: string[];
  commonMistakesVi: string[];
  sampleExercises: LessonExample[];
  orderIndex: number;
}

export interface VideoLesson {
  id: number;
  title: string;
  description: string;
  grade: GradeLevel;
  chapterId: string;
  lessonId: string | null;
  problemTypeId: string | null;
  level: 'basic' | 'intermediate' | 'advanced';
  teacherName: string;
  durationSec: number;
  videoUrl: string;
  thumbnailUrl: string;
  orderIndex: number;
  isPublished: boolean;
  createdAt: string;
  watchedSec?: number;
  completed?: boolean;
  isFavorite?: boolean;
}

export type QuestionType = 'mcq' | 'tf' | 'short';
export type DifficultyLevel = 1 | 2 | 3 | 4;
export type ErrorCategory =
  | 'knowledge'
  | 'formula'
  | 'unit'
  | 'calculation'
  | 'reasoning'
  | 'reading'
  | 'unclassified';

export interface Question {
  id: string;
  grade: GradeLevel;
  chapterId: string;
  lessonId?: string;
  problemTypeId?: string;
  type: QuestionType;
  difficulty: DifficultyLevel;
  stemVi: string;
  options: string[];
  correctAnswer: string;
  explanationVi: string;
  formulaIds: string[];
  defaultErrorCategory?: ErrorCategory;
}

export interface WrongAnswerRecord {
  id: number;
  questionId: string;
  stemVi: string;
  grade: GradeLevel;
  chapterId: string;
  problemTypeId?: string;
  selectedAnswer: string;
  correctAnswer: string;
  explanationVi: string;
  formulaIds: string[];
  errorType: ErrorCategory;
  resolved: boolean;
  createdAt: string;
}

export interface DocumentItem {
  id: number;
  title: string;
  description: string;
  grade: GradeLevel;
  category: 'exam' | 'reference' | 'worksheet' | 'image';
  fileUrl: string;
  fileType: string;
  fileSizeBytes: number;
  createdAt: string;
  isFavorite?: boolean;
}

export interface DailyMission {
  missionKey: string;
  titleVi: string;
  titleEn: string;
  progress: number;
  target: number;
  completed: boolean;
  xpReward: number;
}

export interface DashboardSummary {
  stats: {
    totalStudyMinutes: number;
    completedLessons: number;
    totalQuestions: number;
    correctQuestions: number;
    wrongQuestions: number;
    accuracyPercent: number;
    experimentsRun: number;
    videosCompleted: number;
    xp: number;
    level: number;
    streakDays: number;
  };
  weeklyStudy: { date: string; label: string; minutes: number; xp: number }[];
  scoreHistory: { date: string; score: number; mode: string }[];
  chapterProgress: { chapterId: string; titleVi: string; grade: number; completed: number; total: number }[];
  topicMastery: { topic: string; accuracy: number; attempts: number }[];
  wrongByChapter: { chapterId: string; titleVi: string; count: number }[];
  wrongAnswers: WrongAnswerRecord[];
  recentLesson: { lessonId: string; titleVi: string; grade: number; lastPosition: string } | null;
  missions: DailyMission[];
  recentVideos: VideoLesson[];
  badges: { id: string; nameVi: string; nameEn: string; unlocked: boolean; requirementVi: string }[];
}
