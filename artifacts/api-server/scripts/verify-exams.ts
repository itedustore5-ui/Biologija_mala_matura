/**
 * Проверава тестове са претходних завршних испита:
 *   1. да збир поена задатака одговара пријављеном укупном броју поена,
 *   2. да тачно решен тест носи максималан број поена, а празан ниједан,
 *   3. да делимично тачан одговор носи мање од максимума, али више од нуле,
 *   4. да у ономе што иде клијенту нема тачних одговора.
 *
 * Провера 1 хвата грешку која се иначе примети тек кад ученик преда тест:
 * ако при уносу теста промакне један задатак, укупан број поена се не поклапа,
 * а проценат који ученик види је нетачан за све који су тест већ радили.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { exams } from "../src/data/exams";
import { isScored, type Question } from "../src/data/types";
import { sanitizeQuestion } from "../src/lib/scoring";
import { scoreExam, scoreExamAnswer } from "../src/lib/exam-scoring";

const problems: string[] = [];
const IMAGES = resolve(import.meta.dirname, "..", "..", "biologija-kviz", "public", "images");

function correctAnswerFor(q: Question): string | null {
  switch (q.type) {
    case "single":
      return String(q.correctAnswer);
    case "multi":
      return q.correctAnswers.join(",");
    case "fill":
      return q.fields.map((f) => f.accepted[0]).join("|");
    case "match":
      return q.correctPairs.join(",");
    case "order":
      return q.correctOrder.join(",");
    case "tf":
      return q.correct.map((v) => (v ? "T" : "N")).join(",");
    case "grid":
      return q.correctCells.flatMap((cols, row) => cols.map((c) => `${row}-${c}`)).join(",");
    case "pick":
      return q.correctTokens.join(",");
    default:
      return null;
  }
}

/**
 * Одговор у коме је тачно `hits` ставки, остале без одговора; са `spoil` још
 * једна ставка означена погрешно. null кад тип нема ставке.
 */
function partialAnswer(q: Question, hits: number, spoil: boolean): string | null {
  switch (q.type) {
    case "multi": {
      const wrong = q.options.findIndex((_, i) => !q.correctAnswers.includes(i));
      const picked = q.correctAnswers.slice(0, hits);
      if (spoil && wrong >= 0) picked.push(wrong);
      return picked.join(",");
    }
    case "match":
      return q.correctPairs
        .map((v, i) => (i < hits ? v : spoil && i === hits ? (v + 1) % q.rightItems.length : -1))
        .join(",");
    case "tf":
      return q.correct
        .map((v, i) => (i < hits ? (v ? "T" : "N") : spoil && i === hits ? (v ? "N" : "T") : ""))
        .join(",");
    default:
      return null;
  }
}

const FORBIDDEN_KEYS = [
  "correctAnswer",
  "correctAnswers",
  "correctPairs",
  "correctOrder",
  "correctCells",
  "correctTokens",
  "correct",
  "accepted",
  "acceptable",
  "unacceptable",
  "explanation",
  "standard",
  "answerOrigin",
];

for (const exam of exams) {
  const fail = (message: string) => problems.push(`${exam.key}: ${message}`);

  const ids = new Set<number>();
  for (const q of exam.questions) {
    if (ids.has(q.id)) fail(`број задатка ${q.id} се понавља`);
    ids.add(q.id);
  }

  const sum = exam.questions.filter(isScored).reduce((acc, q) => acc + q.points, 0);
  if (Math.abs(sum - exam.totalPoints) > 0.001)
    fail(`збир поена је ${sum}, а тест је пријављен као ${exam.totalPoints}`);

  const full = new Map<number, string>();
  for (const q of exam.questions) {
    const a = correctAnswerFor(q);
    if (a !== null) full.set(q.id, a);
  }

  const perfect = scoreExam(exam.questions, full);
  if (Math.abs(perfect.earned - perfect.total) > 0.001)
    fail(`тачно решен тест носи ${perfect.earned} од ${perfect.total} поена`);

  const empty = scoreExam(exam.questions, new Map());
  if (empty.earned !== 0) fail("празан тест носи поене");

  for (const q of exam.questions) {
    if (!isScored(q)) continue;

    if (q.image && !existsSync(resolve(IMAGES, q.image)))
      fail(`задатак ${q.id}: слика „${q.image}“ не постоји у public/images`);

    // Сваки задатак носи највише 1 бод, као на испиту.
    if (q.points !== 1) fail(`задатак ${q.id}: носи ${q.points} бодова, а на испиту највише 1`);

    // Пола бода по кључу: толико тачних ставки без иједне нетачне носи 0,5, а
    // иста ствар са једном погрешно означеном ставком — 0.
    if (q.halfCredit !== undefined) {
      const half = partialAnswer(q, q.halfCredit, false);
      const spoiled = partialAnswer(q, q.halfCredit, true);
      if (half === null) fail(`задатак ${q.id}: тип „${q.type}“ нема ставке за пола бода`);
      else {
        const got = scoreExamAnswer(q, half);
        if (got !== q.points / 2)
          fail(`задатак ${q.id}: ${q.halfCredit} тачне ставке носе ${got}, а по кључу ${q.points / 2}`);
        if (spoiled !== null && scoreExamAnswer(q, spoiled) !== 0)
          fail(`задатак ${q.id}: пола бода остаје и уз погрешно означену ставку`);
      }
    } else if (q.type !== "single" && q.type !== "fill" && q.type !== "open") {
      // Без пола бода у кључу: делимично тачан одговор не носи ништа.
      const some = partialAnswer(q, 1, false);
      if (some !== null && scoreExamAnswer(q, some) !== 0)
        fail(`задатак ${q.id}: делимично тачан одговор носи бодове, а кључ их не предвиђа`);
    }

    const sanitized = sanitizeQuestion(q) as Record<string, unknown>;
    for (const key of FORBIDDEN_KEYS)
      if (key in sanitized) fail(`задатак ${q.id}: поље „${key}“ стиже клијенту`);
  }
}

if (exams.length === 0) {
  console.log("Још није унет ниједан тест са претходних завршних испита.");
  console.log("Тестови се уносе са: node scripts/import-exam.mjs <fajl.json>");
} else {
  console.log(`Тестова: ${exams.length}`);
  for (const e of exams) {
    console.log(
      `  ${e.label} — ${e.questions.length} задатака, ${e.totalPoints} поена`,
    );
  }
}

if (problems.length > 0) {
  console.error(`\nНађено ${problems.length} проблема:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

console.log("\nСве провере су прошле.");
