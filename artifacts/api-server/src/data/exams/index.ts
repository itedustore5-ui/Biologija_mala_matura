import { zavrsni2023Jun } from "./zavrsni-2023-jun";
import { zavrsni2024Jun } from "./zavrsni-2024-jun";
import { zavrsni2025 } from "./zavrsni-2025";
import { zavrsni2026Jun } from "./zavrsni-2026-jun";
import type { Question } from "../types";

/**
 * Тестови са претходних завршних испита (мала матура).
 *
 * Држе се одвојено од збирке зато што им је бодовање другачије: тест се бодује
 * по званичном упутству за прегледање (сваки задатак највише 1 бод, 0,5 бода
 * само где кључ то предвиђа — `halfCredit`), док се задаци за вежбање бодују
 * 0/1. Просек преко једног и другог не значи ништа,
 * па се и покушаји чувају одвојено — `quiz_attempts.exam_key` је NULL за
 * вежбање, а за испит носи кључ теста.
 */
export type ExamTest = {
  /** Стабилан кључ, нпр. „zavrsni-2025-juni“. Уписује се у покушај. */
  key: string;
  year: number;
  label: string;
  /** Рок: „јунски“, „августовски“ и сл. */
  term?: string;
  /** Укупан број поена на тесту. */
  totalPoints: number;
  /** Трајање у минутима, како је прописано на испиту. */
  durationMinutes?: number;
  note?: string;
  questions: Question[];
};

/**
 * Тестови се уносе скриптом `scripts/import-exam.mjs`, која из JSON-а гради
 * фајл у овом фолдеру и додаје га овде. Унети су званични тестови из биологије
 * са завршних испита 2023–2026 и тачни одговори из званичних упутстава за
 * прегледање (`testovi iz prethodnih godina/`).
 *
 * Тестови не наводе ниво ни област задатка. Област је одређена по садржају
 * задатка, а ниво је замена коју уписује скрипта („srednji“) — у анализи по
 * нивоима ове ставке не треба рачунати.
 */
// Новији тест иде први.
export const exams: ExamTest[] = [
  zavrsni2026Jun,
  zavrsni2025,
  zavrsni2024Jun,
  zavrsni2023Jun,
];

const byKey = new Map(exams.map((e) => [e.key, e]));

export const examByKey = (key: string): ExamTest | undefined => byKey.get(key);

/** Преглед за листу тестова — без задатака, да ништа не цури пре почетка. */
export const examSummaries = () =>
  exams.map((e) => ({
    key: e.key,
    year: e.year,
    label: e.label,
    term: e.term,
    totalPoints: e.totalPoints,
    durationMinutes: e.durationMinutes,
    note: e.note,
    questionCount: e.questions.length,
  }));
