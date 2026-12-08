import { books, getBook } from "../data";
import type {
  AppData,
  Book,
  BookStudy,
  DailyReading,
  StudyMode,
  StudyPlan,
  StudyRecord,
  StudySettings,
  WordProgress,
  WordStatus
} from "../types";

// Keep the original storage namespace so existing learning progress survives the rebrand.
export const STORAGE_KEY = "shici.vocabulary.data.v5";
export const LEGACY_STORAGE_KEYS = [
  "shici.vocabulary.data.v4",
  "shici.vocabulary.data.v3",
  "shici.vocabulary.data.v2"
];

export const DEFAULT_SETTINGS: StudySettings = {
  wordsPerPortion: 10,
  portionsPerDay: 1,
  dailyWordGoal: 30,
  defaultMode: "reading"
};

export function dateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function seededRandom(seed: number): () => number {
  let value = seed;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffledIds(ids: string[], seed = Date.now()): string[] {
  const output = [...ids];
  const random = seededRandom(seed);
  for (let index = output.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [output[index], output[target]] = [output[target], output[index]];
  }
  return output;
}

export function makeBookStudy(book: Book): BookStudy {
  return {
    progress: {},
    hardDeletedIds: [],
    currentRound: 1,
    roundPortionsCompleted: 0,
    roundStartCount: book.words.length,
    queue: shuffledIds(book.words.map((word) => word.id)),
    queueIndex: 0,
    batch: null,
    dailyWordGoal: 30,
    defaultMode: "reading",
    scrollTop: 0,
    lastVisibleIndex: 0,
    roundStartedAt: new Date().toISOString(),
    lastActivityAt: null
  };
}

function makePlan(book: Book, id = `plan-${book.id}`): StudyPlan {
  return {
    id,
    name: `${book.title}学习计划`,
    bookId: book.id,
    createdAt: new Date().toISOString()
  };
}

export function createInitialData(): AppData {
  const now = new Date().toISOString();
  const plans = [makePlan(books[0])];
  return {
    version: 5,
    activePlanId: plans[0].id,
    plans,
    settings: { ...DEFAULT_SETTINGS },
    books: Object.fromEntries(
      plans.map((plan) => [plan.id, makeBookStudy(getBook(plan.bookId))])
    ),
    history: [],
    dailyReading: [],
    createdAt: now,
    updatedAt: now
  };
}

export function getActivePlan(data: AppData): StudyPlan | undefined {
  return data.plans.find((plan) => plan.id === data.activePlanId) ?? data.plans[0];
}

export function getPlan(data: AppData, planId: string): StudyPlan | undefined {
  return data.plans.find((plan) => plan.id === planId);
}

export function getPlanBook(data: AppData, planId: string): Book {
  return getBook(getPlan(data, planId)?.bookId ?? books[0].id);
}

function ensureUniquePlanName(data: AppData, base: string): string {
  const names = new Set(data.plans.map((plan) => plan.name));
  if (!names.has(base)) return base;
  let index = 2;
  while (names.has(`${base} ${index}`)) index += 1;
  return `${base} ${index}`;
}

export function createPlan(data: AppData, bookId: string): AppData {
  const book = getBook(bookId);
  const id = `plan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const plan: StudyPlan = {
    id,
    name: ensureUniquePlanName(data, `${book.title}学习计划`),
    bookId: book.id,
    createdAt: new Date().toISOString()
  };
  return {
    ...data,
    activePlanId: id,
    plans: [...data.plans, plan],
    books: { ...data.books, [id]: makeBookStudy(book) },
    updatedAt: new Date().toISOString()
  };
}

export function deletePlan(data: AppData, planId: string): AppData {
  if (data.plans.length <= 1) return data;
  const plans = data.plans.filter((plan) => plan.id !== planId);
  const states = { ...data.books };
  delete states[planId];
  return {
    ...data,
    activePlanId:
      data.activePlanId === planId ? plans[0]?.id ?? "" : data.activePlanId,
    plans,
    books: states,
    dailyReading: data.dailyReading.filter((entry) => entry.planId !== planId),
    updatedAt: new Date().toISOString()
  };
}

export function switchPlan(data: AppData, planId: string): AppData {
  if (!data.plans.some((plan) => plan.id === planId)) return data;
  return { ...data, activePlanId: planId, updatedAt: new Date().toISOString() };
}

export function updatePlanGoal(
  data: AppData,
  planId: string,
  dailyWordGoal: number
): AppData {
  const study = data.books[planId];
  if (!study) return data;
  return {
    ...data,
    books: {
      ...data.books,
      [planId]: {
        ...study,
        dailyWordGoal: Math.min(200, Math.max(5, Math.round(dailyWordGoal)))
      }
    },
    updatedAt: new Date().toISOString()
  };
}

export function updatePlanMode(
  data: AppData,
  planId: string,
  defaultMode: StudyMode
): AppData {
  const study = data.books[planId];
  if (!study) return data;
  return {
    ...data,
    books: { ...data.books, [planId]: { ...study, defaultMode } },
    updatedAt: new Date().toISOString()
  };
}

export function statusOf(study: BookStudy, wordId: string): WordProgress {
  return study.progress[wordId] ?? { status: "new", updatedAt: "" };
}

export function activeWordIds(book: Book, study: BookStudy): string[] {
  const removed = new Set(study.hardDeletedIds ?? []);
  return book.words
    .map((word) => word.id)
    .filter((id) => statusOf(study, id).status === "new" && !removed.has(id));
}

export function familiarWordIds(book: Book, study: BookStudy): string[] {
  return book.words
    .map((word) => word.id)
    .filter((id) => statusOf(study, id).status === "familiar");
}

export function deletedWordIds(book: Book, study: BookStudy): string[] {
  return book.words
    .map((word) => word.id)
    .filter((id) => statusOf(study, id).status === "deleted");
}

export function readingWordIds(book: Book, study: BookStudy): string[] {
  return readingEntries(book, study).map((entry) => entry.wordId);
}

export interface ReadingEntry {
  wordId: string;
  position: number;
}

export interface ReadingSlot extends ReadingEntry {
  hidden: boolean;
}

export function readingSlots(book: Book, study: BookStudy): ReadingSlot[] {
  const knownIds = new Set(book.words.map((word) => word.id));
  const removed = new Set(study.hardDeletedIds ?? []);
  return study.queue
    .map((wordId, position) => {
      const status = statusOf(study, wordId).status;
      return {
        wordId,
        position,
        hidden:
          !knownIds.has(wordId) ||
          removed.has(wordId) ||
          status === "deleted" ||
          status === "familiar"
      };
    })
    .filter((entry) => knownIds.has(entry.wordId));
}

export function readingEntries(book: Book, study: BookStudy): ReadingEntry[] {
  return readingSlots(book, study)
    .filter((entry) => !entry.hidden)
    .map(({ wordId, position }) => ({ wordId, position }));
}

export function getTodayReading(
  dailyReading: AppData["dailyReading"] | undefined,
  planId: string,
  day = dateKey()
) {
  return (dailyReading ?? []).find(
    (entry) => entry.planId === planId && entry.date === day
  );
}

export function updateReadingProgress(
  data: AppData,
  planId: string,
  scrollTop: number,
  visibleIndex: number
): AppData {
  const study = data.books[planId];
  if (!study) return data;
  const now = new Date().toISOString();
  const day = dateKey();
  const safeScrollTop = Math.max(0, Math.round(scrollTop));
  const safeVisibleIndex = Math.max(0, Math.round(visibleIndex));
  const existing = getTodayReading(data.dailyReading, planId, day);
  const startVisibleIndex =
    existing?.startVisibleIndex ??
    (study.lastActivityAt ? study.lastVisibleIndex : 0);
  const wordsRead = Math.max(0, safeVisibleIndex - startVisibleIndex);
  const plan = getPlan(data, planId);

  return {
    ...data,
    books: {
      ...data.books,
      [planId]: {
        ...study,
        scrollTop: safeScrollTop,
        lastVisibleIndex: safeVisibleIndex,
        lastActivityAt: now
      }
    },
    dailyReading: [
      {
        date: day,
        planId,
        bookId: plan?.bookId ?? "",
        scrollTop: safeScrollTop,
        visibleIndex: safeVisibleIndex,
        startVisibleIndex,
        wordsRead,
        updatedAt: now
      },
      ...(data.dailyReading ?? []).filter(
        (entry) => !(entry.planId === planId && entry.date === day)
      )
    ],
    updatedAt: now
  };
}

export function updateWordStatus(
  data: AppData,
  wordId: string,
  status: WordStatus,
  planId = data.activePlanId
): AppData {
  const study = data.books[planId];
  if (!study) return data;
  const progress = { ...study.progress };
  if (status === "new") delete progress[wordId];
  else progress[wordId] = { status, updatedAt: new Date().toISOString() };
  return {
    ...data,
    books: {
      ...data.books,
      [planId]: { ...study, progress, lastActivityAt: new Date().toISOString() }
    },
    updatedAt: new Date().toISOString()
  };
}

export function markWordKnown(
  data: AppData,
  wordId: string,
  planId = data.activePlanId
): AppData {
  const study = data.books[planId];
  if (!study) return data;

  return {
    ...data,
    books: {
      ...data.books,
      [planId]: {
        ...study,
        progress: {
          ...study.progress,
          [wordId]: { status: "familiar", updatedAt: new Date().toISOString() }
        },
        lastActivityAt: new Date().toISOString()
      }
    },
    updatedAt: new Date().toISOString()
  };
}

export function hardDeleteWord(
  data: AppData,
  wordId: string,
  planId = data.activePlanId
): AppData {
  const study = data.books[planId];
  if (!study) return data;
  const progress = { ...study.progress };
  delete progress[wordId];
  return {
    ...data,
    books: {
      ...data.books,
      [planId]: {
        ...study,
        progress,
        queue: study.queue,
        hardDeletedIds: Array.from(
          new Set([...(study.hardDeletedIds ?? []), wordId])
        ),
        lastActivityAt: new Date().toISOString()
      }
    },
    updatedAt: new Date().toISOString()
  };
}

export function startNextRound(data: AppData, planId = data.activePlanId): AppData {
  const study = data.books[planId];
  const plan = getPlan(data, planId);
  if (!study || !plan) return data;
  const book = getBook(plan.bookId);
  const active = activeWordIds(book, study);
  if (!active.length) return data;
  return {
    ...data,
    books: {
      ...data.books,
      [planId]: {
        ...study,
        currentRound: study.currentRound + 1,
        roundPortionsCompleted: 0,
        roundStartCount: active.length,
        queue: shuffledIds(active, Date.now() + study.currentRound),
        queueIndex: 0,
        batch: null,
        scrollTop: 0,
        lastVisibleIndex: 0,
        roundStartedAt: new Date().toISOString()
      }
    },
    updatedAt: new Date().toISOString()
  };
}

export function resetPlanProgress(data: AppData, planId = data.activePlanId): AppData {
  const plan = getPlan(data, planId);
  if (!plan) return data;
  return {
    ...data,
    books: { ...data.books, [planId]: makeBookStudy(getBook(plan.bookId)) },
    history: data.history.filter(
      (record) => record.bookId !== plan.bookId
    ),
    dailyReading: data.dailyReading.filter((entry) => entry.planId !== planId),
    updatedAt: new Date().toISOString()
  };
}

export function getStreak(records: Array<{ date: string }>): number {
  if (!records.length) return 0;
  const days = new Set(records.map((record) => record.date));
  let cursor = new Date();
  if (!days.has(dateKey(cursor))) {
    cursor = new Date(cursor.getTime() - 86400000);
  }
  let streak = 0;
  while (days.has(dateKey(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 86400000);
  }
  return streak;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function normalizeInteger(value: unknown, fallback: number, min: number, max: number): number {
  const number = typeof value === "number" && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function normalizeProgress(value: unknown): Record<string, WordProgress> {
  const output: Record<string, WordProgress> = {};
  for (const [wordId, raw] of Object.entries(asRecord(value))) {
    const entry = asRecord(raw);
    if (!["new", "familiar", "deleted"].includes(String(entry.status))) continue;
    output[wordId] = {
      status: entry.status as WordStatus,
      updatedAt: typeof entry.updatedAt === "string" ? entry.updatedAt : ""
    };
  }
  return output;
}

export function restoreData(value: unknown): AppData | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Record<string, unknown>;
  if (![2, 3, 4, 5].includes(Number(candidate.version))) return null;
  if (!Array.isArray(candidate.history)) return null;
  const rawStates = asRecord(candidate.books);
  if (!Object.keys(rawStates).length) return null;
  const rawSettings = asRecord(candidate.settings);
  const legacyMode = rawSettings.defaultMode === "memory" ? "memory" : "reading";
  const isV4 = Number(candidate.version) >= 4 && Array.isArray(candidate.plans);

  let plans: StudyPlan[] = [];
  if (isV4) {
    plans = (candidate.plans as unknown[])
      .map((item) => asRecord(item))
      .filter(
        (plan) =>
          typeof plan.id === "string" &&
          typeof plan.bookId === "string" &&
          books.some((book) => book.id === plan.bookId)
      )
      .map((plan) => ({
        id: plan.id as string,
        name:
          typeof plan.name === "string"
            ? plan.name
            : `${getBook(plan.bookId as string).title}学习计划`,
        bookId: plan.bookId as string,
        createdAt:
          typeof plan.createdAt === "string"
            ? plan.createdAt
            : new Date().toISOString()
      }));
  }
  if (!plans.length) {
    plans = books
      .filter((book) => Boolean(rawStates[book.id]))
      .map((book) => makePlan(book));
    if (!plans.length) plans = books.map((book) => makePlan(book));
  }

  const normalizedStates: Record<string, BookStudy> = {};
  for (const plan of plans) {
    const book = getBook(plan.bookId);
    const planState = asRecord(rawStates[plan.id]);
    const raw = Object.keys(planState).length
      ? planState
      : asRecord(rawStates[book.id]);
    const knownIds = new Set(book.words.map((word) => word.id));
    const progress = normalizeProgress(raw.progress);
    const hardDeletedIds = Array.isArray(raw.hardDeletedIds)
      ? raw.hardDeletedIds.filter(
          (id): id is string => typeof id === "string" && knownIds.has(id)
        )
      : [];
    const fallbackIds = book.words
      .map((word) => word.id)
      .filter((id) => progress[id]?.status !== "familiar" && !hardDeletedIds.includes(id));
    const savedQueue = Array.isArray(raw.queue)
      ? raw.queue.filter(
          (id): id is string =>
            typeof id === "string" &&
            knownIds.has(id) &&
            !hardDeletedIds.includes(id)
        )
      : [];
    const queue = savedQueue.length ? savedQueue : shuffledIds(fallbackIds);
    normalizedStates[plan.id] = {
      progress,
      hardDeletedIds,
      currentRound: normalizeInteger(raw.currentRound, 1, 1, 99),
      roundPortionsCompleted: normalizeInteger(raw.roundPortionsCompleted ?? raw.roundDaysCompleted, 0, 0, 10000),
      roundStartCount: normalizeInteger(raw.roundStartCount, book.words.length, 0, 100000),
      queue,
      queueIndex: normalizeInteger(raw.queueIndex, 0, 0, queue.length),
      batch: null,
      dailyWordGoal: normalizeInteger(raw.dailyWordGoal ?? rawSettings.dailyWordGoal, 30, 5, 200),
      defaultMode:
        raw.defaultMode === "memory" || legacyMode === "memory" ? "memory" : "reading",
      scrollTop: normalizeInteger(raw.scrollTop, 0, 0, 10000000),
      lastVisibleIndex: normalizeInteger(
        raw.lastVisibleIndex,
        0,
        0,
        Math.max(0, queue.length - 1)
      ),
      roundStartedAt:
        typeof raw.roundStartedAt === "string"
          ? raw.roundStartedAt
          : new Date().toISOString(),
      lastActivityAt:
        typeof raw.lastActivityAt === "string" ? raw.lastActivityAt : null
    };
  }

  const planByBook = new Map(plans.map((plan) => [plan.bookId, plan.id]));
  const history: StudyRecord[] = candidate.history
    .map((item) => asRecord(item))
    .filter((record) => typeof record.bookId === "string")
    .map((record) => ({
      id: typeof record.id === "string" ? record.id : `${Date.now()}-${Math.random()}`,
      date: typeof record.date === "string" ? record.date : dateKey(),
      completedAt:
        typeof record.completedAt === "string" ? record.completedAt : new Date().toISOString(),
      bookId: record.bookId as string,
      round: normalizeInteger(record.round, 1, 1, 99),
      reviewed: normalizeInteger(record.reviewed, 0, 0, 100000),
      familiar: normalizeInteger(record.familiar, 0, 0, 100000),
      deleted: normalizeInteger(record.deleted, 0, 0, 100000)
    }))
    .slice(0, 500);

  const dailyReading: DailyReading[] = Array.isArray(candidate.dailyReading)
    ? candidate.dailyReading
        .map((item) => asRecord(item))
        .filter((entry) => typeof entry.date === "string" && typeof entry.bookId === "string")
        .map((entry) => {
          const bookId = entry.bookId as string;
          const planId =
            typeof entry.planId === "string" && normalizedStates[entry.planId]
              ? entry.planId
              : planByBook.get(bookId) ?? plans[0]?.id ?? "";
          const visibleIndex = normalizeInteger(entry.visibleIndex, 0, 0, 100000000);
          const startVisibleIndex = normalizeInteger(
            entry.startVisibleIndex,
            Math.max(-1, visibleIndex - 1),
            -1,
            100000000
          );
          return {
            date: entry.date as string,
            planId,
            bookId,
            scrollTop: normalizeInteger(entry.scrollTop, 0, 0, 10000000),
            visibleIndex,
            startVisibleIndex,
            wordsRead: normalizeInteger(
              entry.wordsRead,
              Math.max(1, visibleIndex - startVisibleIndex),
              0,
              100000000
            ),
            updatedAt:
              typeof entry.updatedAt === "string"
                ? entry.updatedAt
                : new Date().toISOString()
          };
        })
        .filter((entry) => Boolean(normalizedStates[entry.planId]))
        .slice(0, 2000)
    : [];

  const requestedPlanId =
    typeof candidate.activePlanId === "string" &&
    normalizedStates[candidate.activePlanId]
      ? candidate.activePlanId
      : typeof candidate.activeBookId === "string" &&
          planByBook.has(candidate.activeBookId)
        ? planByBook.get(candidate.activeBookId) as string
        : plans[0].id;
  const now = new Date().toISOString();
  return {
    version: 5,
    activePlanId: requestedPlanId,
    plans,
    settings: {
      wordsPerPortion: normalizeInteger(rawSettings.wordsPerPortion, 10, 1, 100),
      portionsPerDay: normalizeInteger(rawSettings.portionsPerDay, 1, 1, 20),
      dailyWordGoal: normalizeInteger(rawSettings.dailyWordGoal, 30, 5, 200),
      defaultMode: legacyMode
    },
    books: normalizedStates,
    history,
    dailyReading,
    createdAt: typeof candidate.createdAt === "string" ? candidate.createdAt : now,
    updatedAt: typeof candidate.updatedAt === "string" ? candidate.updatedAt : now
  };
}

export function loadData(): AppData {
  for (const key of [STORAGE_KEY, ...LEGACY_STORAGE_KEYS]) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const restored = restoreData(JSON.parse(raw));
      if (restored) return restored;
    } catch {
      // Try the next storage version.
    }
  }
  return createInitialData();
}
