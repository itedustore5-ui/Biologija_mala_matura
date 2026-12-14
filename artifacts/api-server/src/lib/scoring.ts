import type { Question } from "../data/types";
import { isScored } from "../data/types";

/**
 * Одговор ученика се преноси као стринг јер долази кроз једно поље у бази
 * (`quiz_attempts.answers`). Формат по типу задатка:
 *   single  "2"
 *   multi   "0,3"                 (индекси, редослед небитан)
 *   fill    "реч|друга реч"       (поља раздвојена усправном цртом)
 *   match   "1,0,2"               (за сваки ред индекс колоне)
 *   order   "2,1,3"               (за сваку ставку њена позиција)
 *   tf      "T,N,T"
 *   grid    "0-1,0-2,3-0"         (обојена поља као ред-колона, редослед небитан)
 *   pick    "1,4,7"               (индекси изабраних жетона)
 *   open    слободан текст        (не бодује се)
 */

/**
 * Српска латиница → ћирилица. Двословни гласови иду први, иначе би „lj“
 * постало „лј“. „dj“ се намерно не пресловљава у „ђ“: у „podjednako“ то су
 * два гласа, а ученик који зна „ђ“ откуца „đ“.
 */
const LATIN_DIGRAPHS: [string, string][] = [
  ["dž", "џ"],
  ["lj", "љ"],
  ["nj", "њ"],
];
const LATIN_LETTERS: Record<string, string> = {
  a: "а", b: "б", c: "ц", č: "ч", ć: "ћ", d: "д", đ: "ђ", e: "е", f: "ф",
  g: "г", h: "х", i: "и", j: "ј", k: "к", l: "л", m: "м", n: "н", o: "о",
  p: "п", r: "р", s: "с", š: "ш", t: "т", u: "у", v: "в", z: "з", ž: "ж",
};

const toCyrillic = (value: string) => {
  let out = value;
  for (const [latin, cyrillic] of LATIN_DIGRAPHS) out = out.replaceAll(latin, cyrillic);
  return [...out].map((ch) => LATIN_LETTERS[ch] ?? ch).join("");
};

/**
 * Нормализација слободно уписаног одговора пре поређења: без размака на
 * крајевима, мала слова, сажети размаци, без интерпункције на крају и
 * латиница пресловљена у ћирилицу.
 *
 * Пресловљавање је ту зато што дете које откуца „Imenica“ зна исто колико и
 * оно које откуца „именица“ — телефон му је само на латиничној тастатури.
 * Слова којих у српској латиници нема (x, y, q, w) остају каква јесу, па се
 * ознаке хромозома X и Y пореде као латиничне, како и стоје у шеми.
 */
export const normalizeText = (value: string) =>
  toCyrillic(
    value
      .normalize("NFC")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ")
      .replace(/[.,;:!?]+$/g, ""),
  );

const parseIndices = (answer: string) =>
  answer
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "")
    .map(Number)
    .filter((n) => Number.isInteger(n));

const sameSet = (a: number[], b: number[]) => {
  const x = [...new Set(a)].sort((m, n) => m - n);
  const y = [...new Set(b)].sort((m, n) => m - n);
  return x.length === y.length && x.every((v, i) => v === y[i]);
};

/** Обојена поља табеле као скуп „ред-колона“; неисправни уноси се одбацују. */
export const parseCells = (answer: string) =>
  new Set(
    answer
      .split(",")
      .map((part) => part.trim())
      .filter((part) => /^\d+-\d+$/.test(part)),
  );

export const cellsOf = (correctCells: number[][]) =>
  new Set(correctCells.flatMap((cols, row) => cols.map((col) => `${row}-${col}`)));

const sameStrings = (a: Set<string>, b: Set<string>) =>
  a.size === b.size && [...a].every((v) => b.has(v));

/**
 * Бодовање је све-или-ништа по задатку: делимично тачан одговор у вежбању не
 * носи пола поена (делимичне поене рачуна само `exam-scoring.ts`).
 */
export function scoreAnswer(question: Question, answer: string): boolean {
  if (!isScored(question)) return false;
  if (answer === undefined || answer === null || answer.trim() === "") return false;

  switch (question.type) {
    case "single":
      return Number(answer) === question.correctAnswer;

    case "multi":
      return sameSet(parseIndices(answer), question.correctAnswers);

    case "fill": {
      const given = answer.split("|");
      if (given.length !== question.fields.length) return false;
      return question.fields.every((field, i) =>
        field.accepted.some((variant) => normalizeText(variant) === normalizeText(given[i] ?? "")),
      );
    }

    case "match": {
      const given = parseIndices(answer);
      return (
        given.length === question.correctPairs.length &&
        given.every((v, i) => v === question.correctPairs[i])
      );
    }

    case "order": {
      const given = parseIndices(answer);
      return (
        given.length === question.correctOrder.length &&
        given.every((v, i) => v === question.correctOrder[i])
      );
    }

    case "tf": {
      const given = answer.split(",").map((v) => v.trim().toUpperCase());
      return (
        given.length === question.correct.length &&
        question.correct.every((v, i) => (v ? given[i] === "T" : given[i] === "N"))
      );
    }

    case "grid":
      return sameStrings(parseCells(answer), cellsOf(question.correctCells));

    case "pick":
      return sameSet(parseIndices(answer), question.correctTokens);

    default:
      return false;
  }
}

/** Задатак онако како га види ученик пре него што одговори. */
export type SanitizedQuestion = {
  id: number;
  level: string;
  area: string;
  points: number;
  type: Question["type"];
  question: string;
  passage?: string;
  source?: string;
  image?: string;
  hint?: string;
  scored: boolean;
  options?: string[];
  optionImages?: string[];
  fields?: { label: string; choices?: string[]; picks?: number }[];
  table?: { rows: string[]; columns: string[] };
  chain?: (number | string)[];
  leftItems?: string[];
  rightItems?: string[];
  extraRight?: boolean;
  items?: string[];
  prefilled?: { position: number; item: number }[];
  slots?: "box" | "circle";
  statements?: string[];
  trueLabel?: string;
  falseLabel?: string;
  rows?: string[];
  columns?: string[];
  tokens?: string[];
  lines?: number;
};

/**
 * Гради се поље по поље, никад преко `{...q}`.
 * Разлог: спреад би при сваком новом пољу у моделу задатка (нпр. `correctCells`
 * или `answerOrigin`) тихо почео да шаље клијенту оно што не сме да види, а то
 * се не би видело ни на једном екрану — тек у мрежном саобраћају. Верификатор
 * `verify:scoring` ово проверава.
 */
export function sanitizeQuestion(q: Question): SanitizedQuestion {
  const base: SanitizedQuestion = {
    id: q.id,
    level: q.level,
    area: q.area,
    points: q.points,
    type: q.type,
    question: q.question,
    scored: isScored(q),
  };
  if (q.passage !== undefined) base.passage = q.passage;
  if (q.source !== undefined) base.source = q.source;
  if (q.image !== undefined) base.image = q.image;
  if (q.hint !== undefined) base.hint = q.hint;

  switch (q.type) {
    case "single":
      base.options = [...q.options];
      if (q.optionImages !== undefined) base.optionImages = [...q.optionImages];
      break;
    case "multi":
      base.options = [...q.options];
      break;
    case "fill":
      // `accepted` никад не иде клијенту; понуђене речи иду — у књизи их
      // ученик види исписане уз задатак.
      base.fields = q.fields.map((f) => {
        const field: { label: string; choices?: string[]; picks?: number } = { label: f.label };
        if (f.choices !== undefined) field.choices = [...f.choices];
        if (f.picks !== undefined) field.picks = f.picks;
        return field;
      });
      if (q.table !== undefined)
        base.table = { rows: [...q.table.rows], columns: [...q.table.columns] };
      if (q.chain !== undefined) base.chain = [...q.chain];
      break;
    case "match":
      base.leftItems = [...q.leftItems];
      base.rightItems = [...q.rightItems];
      if (q.extraRight !== undefined) base.extraRight = q.extraRight;
      break;
    case "order":
      base.items = [...q.items];
      if (q.prefilled !== undefined) base.prefilled = q.prefilled.map((g) => ({ ...g }));
      if (q.slots !== undefined) base.slots = q.slots;
      break;
    case "tf":
      base.statements = [...q.statements];
      if (q.trueLabel !== undefined) base.trueLabel = q.trueLabel;
      if (q.falseLabel !== undefined) base.falseLabel = q.falseLabel;
      break;
    case "grid":
      base.rows = [...q.rows];
      base.columns = [...q.columns];
      break;
    case "pick":
      base.tokens = [...q.tokens];
      break;
    case "open":
      if (q.lines !== undefined) base.lines = q.lines;
      break;
  }

  return base;
}

/** Тачан одговор и објашњење — шаље се тек пошто је ученик предао одговор. */
export type RevealedQuestion = {
  id: number;
  explanation: string;
  standard?: string;
  correctAnswer?: number;
  correctAnswers?: number[];
  correctFields?: string[][];
  correctPairs?: number[];
  correctOrder?: number[];
  correct?: boolean[];
  correctCells?: number[][];
  correctTokens?: number[];
  acceptable?: string;
  unacceptable?: string;
};

export function revealQuestion(q: Question): RevealedQuestion {
  const out: RevealedQuestion = { id: q.id, explanation: q.explanation };
  if (q.standard !== undefined) out.standard = q.standard;

  switch (q.type) {
    case "single":
      out.correctAnswer = q.correctAnswer;
      break;
    case "multi":
      out.correctAnswers = [...q.correctAnswers];
      break;
    case "fill":
      out.correctFields = q.fields.map((f) => [...f.accepted]);
      break;
    case "match":
      out.correctPairs = [...q.correctPairs];
      break;
    case "order":
      out.correctOrder = [...q.correctOrder];
      break;
    case "tf":
      out.correct = [...q.correct];
      break;
    case "grid":
      out.correctCells = q.correctCells.map((cols) => [...cols]);
      break;
    case "pick":
      out.correctTokens = [...q.correctTokens];
      break;
    case "open":
      out.acceptable = q.acceptable;
      if (q.unacceptable !== undefined) out.unacceptable = q.unacceptable;
      break;
  }

  return out;
}
