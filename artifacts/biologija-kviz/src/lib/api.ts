// Типови прате оно што сервер стварно шаље. Тачни одговори нису део задатка
// него стижу тек у одговору на предају (`AttemptResult.reveal`) — зато их овде
// и нема на `Question`.

export type Level = "osnovni" | "srednji" | "napredni";
export type Area = "osobine" | "gradja" | "nasledjivanje" | "ekosistem" | "zdravlje";

export type QuestionType =
  | "single"
  | "multi"
  | "fill"
  | "match"
  | "order"
  | "tf"
  | "grid"
  | "pick"
  | "open";

export type Question = {
  id: number;
  level: Level;
  area: Area;
  points: number;
  type: QuestionType;
  question: string;
  passage?: string;
  source?: string;
  image?: string;
  hint?: string;
  scored: boolean;
  options?: string[];
  /** Слике понуђених одговора кад су одговори цртежи (графици, кружнице). */
  optionImages?: string[];
  /** `choices`: речи које књига нуди — бирају се уместо куцања; `picks`: колико кућица води у поље. */
  fields?: { label: string; choices?: string[]; picks?: number }[];
  /** Кућице за упис распоређене у табелу; `fields` иду ред по ред. */
  table?: { rows: string[]; columns: string[] };
  /** Шема из књиге: број је индекс поља, текст је кућица већ исписана у књизи. */
  chain?: (number | string)[];
  leftItems?: string[];
  rightItems?: string[];
  extraRight?: boolean;
  items?: string[];
  /** Поља ланца већ попуњена у књизи (position је 1-базно, item индекс ставке). */
  prefilled?: { position: number; item: number }[];
  slots?: "box" | "circle";
  statements?: string[];
  trueLabel?: string;
  falseLabel?: string;
  /** Табела са кружићем у сваком пољу (`grid`). */
  rows?: string[];
  columns?: string[];
  tokens?: string[];
  lines?: number;
};

export type Revealed = {
  id: number;
  explanation: string;
  standard?: string;
  correctAnswer?: number;
  correctAnswers?: number[];
  correctFields?: string[][];
  correctPairs?: number[];
  correctOrder?: number[];
  correct?: boolean[];
  /** correctCells[ред] = колоне чији кружић треба обојити. */
  correctCells?: number[][];
  correctTokens?: number[];
  acceptable?: string;
  unacceptable?: string;
};

/** Одговор на проверу једног задатка; `correct` је null за задатке писања. */
export type CheckResult = {
  id: number;
  scored: boolean;
  correct: boolean | null;
  reveal: Revealed;
};

export type AttemptResult = {
  id: number;
  score: number;
  total: number;
  percentage: number;
  passed: boolean;
  createdAt: string;
  reveal: Revealed[];
  results: { id: number; correct: boolean }[];
};

export type ExamAttemptResult = {
  id: number;
  pointsEarned: number;
  pointsTotal: number;
  percentage: number;
  createdAt: string;
  reveal: Revealed[];
  results: { id: number; points: number; maxPoints: number }[];
};

export type Catalog = {
  /** Контролна грана не вежба; каталог се и тада приказује, али са разлогом. */
  practiceAllowed: boolean;
  practiceReason: string | null;
  levels: {
    key: Level;
    label: string;
    areas: {
      key: Area;
      label: string;
      questionCount: number;
      /** Бројеви задатака из књиге у овој области. */
      questionIds: number[];
      scoredCount: number;
      bestScore: number | null;
      attemptsCount: number;
    }[];
  }[];
};

export type DashboardStats = {
  attemptsCount: number;
  bestScore: number;
  lastScore: number | null;
  solvedCount: number;
  questionCount: number;
  levelScores: {
    key: Level;
    label: string;
    attemptsCount: number;
    bestScore: number | null;
  }[];
};

export type ExamSummary = {
  key: string;
  year: number;
  label: string;
  term?: string;
  totalPoints: number;
  durationMinutes?: number;
  note?: string;
  questionCount: number;
  attemptsCount: number;
  bestPoints: number | null;
};

export type ExamDetail = {
  key: string;
  year: number;
  label: string;
  term?: string;
  totalPoints: number;
  durationMinutes?: number;
  note?: string;
  questions: Question[];
};

export type AuthUser = {
  id: number;
  username: string;
  fullName: string;
  role: "admin" | "student";
  active: boolean;
  neverExpires: boolean;
  quizOnce: boolean;
};

export type ScoreboardEntry = {
  rank: number;
  username: string;
  fullName: string;
  bestScore: number;
  attemptsCount: number;
  lastScore: number | null;
};

/** Лозинке нема: сервер је чува само као хеш, наставник је ресетује. */
export type AdminUser = AuthUser & { createdAt: string };

export type AdminResult = {
  id: number;
  userId: number;
  username: string;
  fullName: string;
  examKey: string | null;
  level: Level | null;
  area: Area | null;
  score: number;
  total: number;
  percentage: number;
  pointsEarned: number | null;
  pointsTotal: number | null;
  passed: boolean;
  createdAt: string;
};

// Кључ је свој за сваки предмет: на истом домену (нпр. localhost:5000 у
// развоју) апликације за више предмета би иначе делиле пријаву.
export const TOKEN_KEY = "biologija-matura-token";

/** Бодови онако како их пише кључ: „2,5“, не „2.5“. */
export const formatPoints = (value: number) => String(value).replace(".", ",");

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error((data as { message?: string })?.message ?? "Дошло је до грешке.");
  }
  return data as T;
}

/** Називи области дословно из образовних стандарда за биологију. */
export const AREA_LABELS: Record<Area, string> = {
  osobine: "Особине живих бића",
  gradja: "Јединство грађе и функције као основа живота",
  nasledjivanje: "Наслеђивање и еволуција",
  ekosistem: "Живот у екосистему",
  zdravlje: "Човек и здравље",
};

export const AREA_SHORT: Record<Area, string> = {
  osobine: "Особине живих бића",
  gradja: "Грађа и функција",
  nasledjivanje: "Наслеђивање и еволуција",
  ekosistem: "Екосистем",
  zdravlje: "Човек и здравље",
};

export const LEVEL_LABELS: Record<Level, string> = {
  osnovni: "Основни ниво",
  srednji: "Средњи ниво",
  napredni: "Напредни ниво",
};

/**
 * Одговор се шаље као стринг, у формату који сервер очекује по типу задатка.
 * Клијент нигде не пореди одговор са тачним — тачан одговор ни не добија док
 * не преда своје решење.
 */
export type AnswerMap = Record<number, string>;

// ── Истраживање ────────────────────────────────────────────────────────────
// Апликација уз улогу алата за учење служи и као инструмент мерења. Ови типови
// прате оно што о студији враћа сервер; клијент ни овде ништа не одлучује.

export type Phase = "T0" | "vezbanje" | "T30" | "T90";
export type MeasurementPhase = "T0" | "T30" | "T90";
export type StudyArm = "eksperimentalna" | "kontrolna";

export type StudySettings = {
  currentPhase: Phase | null;
  examOpen: boolean;
  practiceOpen: boolean;
  forms: { A: string | null; B: string | null; C: string | null };
  updatedAt: string;
  options?: {
    phases: Phase[];
    measurementPhases: MeasurementPhase[];
    forms: ("A" | "B" | "C")[];
    arms: StudyArm[];
    rotationGroups: number[];
    exams: { key: string; label: string }[];
  };
};

export type CompletionRow = {
  id: number;
  fullName: string;
  researchId: string | null;
  classGroup: string | null;
  studyArm: StudyArm | null;
  rotationGroup: number | null;
  consentResearch: boolean;
  practiceCount: number;
  practiceMs: number;
  measurements: Record<
    MeasurementPhase,
    { done: true; percentage: number; at: string } | { done: false; expectedForm: string | null }
  >;
};

export type Completion = {
  currentPhase: Phase | null;
  examOpen: boolean;
  rows: CompletionRow[];
};

export type ResearchAttempt = {
  id: number;
  userId: number;
  fullName: string;
  researchId: string | null;
  examKey: string | null;
  level: Level | null;
  area: Area | null;
  phase: Phase | null;
  form: string | null;
  percentage: number;
  durationMs: number | null;
  invalidatedAt: string | null;
  invalidatedReason: string | null;
  createdAt: string;
};

/**
 * Подаци о уређају колико треба за тумачење (нпр. да ли је рађено на телефону).
 * IP адресу клијент не шаље, а сервер је ни не бележи.
 */
export function clientInfo() {
  return {
    userAgent: navigator.userAgent,
    screen: `${window.screen.width}x${window.screen.height}`,
    mobile: window.matchMedia("(max-width: 767px)").matches,
  };
}
