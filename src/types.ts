export type StudyMode = "reading" | "memory";
export type WordStatus = "new" | "familiar" | "deleted";
export type ViewName =
  | "home"
  | "plans"
  | "library"
  | "history"
  | "settings"
  | "study";

export interface Word {
  id: string;
  word: string;
  phonetic: string;
  definition: string;
}

export interface Book {
  id: string;
  title: string;
  subtitle: string;
  eyebrow: string;
  level: string;
  accent: string;
  source: string;
  words: Word[];
}

export interface WordProgress {
  status: WordStatus;
  updatedAt: string;
}

export interface StudyBatch {
  ids: string[];
  round: number;
  createdAt: string;
}

export interface BookStudy {
  progress: Record<string, WordProgress>;
  hardDeletedIds: string[];
  currentRound: number;
  roundPortionsCompleted: number;
  roundStartCount: number;
  queue: string[];
  queueIndex: number;
  batch: StudyBatch | null;
  dailyWordGoal: number;
  defaultMode: StudyMode;
  scrollTop: number;
  lastVisibleIndex: number;
  roundStartedAt: string;
  lastActivityAt: string | null;
}

export interface StudySettings {
  wordsPerPortion: number;
  portionsPerDay: number;
  dailyWordGoal: number;
  defaultMode: StudyMode;
}

export interface StudyRecord {
  id: string;
  date: string;
  completedAt: string;
  bookId: string;
  round: number;
  reviewed: number;
  familiar: number;
  deleted: number;
}

export interface DailyReading {
  date: string;
  planId: string;
  bookId: string;
  scrollTop: number;
  visibleIndex: number;
  startVisibleIndex: number;
  wordsRead: number;
  updatedAt: string;
}

export interface StudyPlan {
  id: string;
  name: string;
  bookId: string;
  createdAt: string;
}

export interface AppData {
  version: 5;
  activePlanId: string;
  plans: StudyPlan[];
  settings: StudySettings;
  /** Plan state is keyed by plan id so one vocabulary book can have several plans. */
  books: Record<string, BookStudy>;
  history: StudyRecord[];
  dailyReading: DailyReading[];
  createdAt: string;
  updatedAt: string;
}

export interface SessionSummary {
  familiar: number;
  deleted: number;
  reviewed: number;
  remaining: number;
  roundComplete: boolean;
  roundScheduledComplete: boolean;
  todayPortions: number;
  todayPortionsTarget: number;
}
