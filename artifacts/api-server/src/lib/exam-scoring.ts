import type { Question } from "../data/types";
import { isScored } from "../data/types";
import { cellsOf, parseCells, scoreAnswer } from "./scoring";

/**
 * Бодовање завршног испита, по званичном упутству за прегледање:
 *
 *   − Сваки задатак доноси највише 1 бод.
 *   − За било који одговор који се разликује од решења ученик добија 0 бодова.
 *   − 0,5 бодова само у задацима у којима је то предвиђено упутством.
 *
 * Где кључ предвиђа пола бода, увек гласи исто: „два тачна одговора и ниједан
 * нетачан – 0,5 бодова“. Колико тачних ставки треба пише у задатку
 * (`halfCredit`); ставка је ред табеле, тврдња или понуђени одговор. Једна
 * погрешно означена ставка поништава пола бода — иначе би ученик који означи
 * све понуђено добијао поене без знања. Ставка без одговора није нетачна.
 */

const round = (value: number) => Math.round(value * 100) / 100;

const parseIndices = (answer: string) =>
  answer
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p !== "")
    .map(Number)
    .filter((n) => Number.isInteger(n));

/** Колико је ставки тачно, а колико означено погрешно. */
function tally(question: Question, answer: string): { hits: number; wrong: number } | null {
  switch (question.type) {
    case "multi":
    case "pick": {
      const given = new Set(parseIndices(answer));
      const correct = new Set(question.type === "multi" ? question.correctAnswers : question.correctTokens);
      const hits = [...given].filter((g) => correct.has(g)).length;
      return { hits, wrong: given.size - hits };
    }

    case "match": {
      const given = answer.split(",").map((p) => Number(p.trim()));
      let hits = 0;
      let wrong = 0;
      question.correctPairs.forEach((v, i) => {
        const g = given[i];
        if (g === undefined || !Number.isInteger(g) || g < 0) return; // ред без одговора
        if (g === v) hits++;
        else wrong++;
      });
      return { hits, wrong };
    }

    case "order": {
      const given = answer.split(",").map((p) => Number(p.trim()));
      let hits = 0;
      let wrong = 0;
      question.correctOrder.forEach((v, i) => {
        const g = given[i];
        if (g === undefined || !Number.isInteger(g) || g < 1) return;
        if (g === v) hits++;
        else wrong++;
      });
      return { hits, wrong };
    }

    case "tf": {
      const given = answer.split(",").map((v) => v.trim().toUpperCase());
      let hits = 0;
      let wrong = 0;
      question.correct.forEach((v, i) => {
        const g = given[i];
        if (g !== "T" && g !== "N") return; // тврдња без одговора
        if (g === (v ? "T" : "N")) hits++;
        else wrong++;
      });
      return { hits, wrong };
    }

    case "grid": {
      // Ставка је ред табеле. Ред без иједног обојеног кружића нема одговор.
      const given = parseCells(answer);
      const correct = cellsOf(question.correctCells);
      let hits = 0;
      let wrong = 0;
      question.rows.forEach((_, row) => {
        const inRow = (cells: Set<string>) =>
          [...cells].filter((c) => c.startsWith(`${row}-`)).sort().join(",");
        const mine = inRow(given);
        if (mine === "") return;
        if (mine === inRow(correct)) hits++;
        else wrong++;
      });
      return { hits, wrong };
    }

    // Једноструки избор, допуњавање и писање немају ставке.
    default:
      return null;
  }
}

export function scoreExamAnswer(question: Question, answer: string): number {
  if (!isScored(question)) return 0;
  if (!answer || answer.trim() === "") return 0;

  // Потпуно тачан одговор носи све поене.
  if (scoreAnswer(question, answer)) return round(question.points);

  // Пола бода само где га кључ предвиђа.
  if (question.halfCredit === undefined) return 0;
  const counted = tally(question, answer);
  if (!counted || counted.wrong > 0) return 0;
  return counted.hits >= question.halfCredit ? round(question.points / 2) : 0;
}

export function scoreExam(
  questions: Question[],
  answers: Map<number, string>,
): { earned: number; total: number } {
  let earned = 0;
  let total = 0;
  for (const q of questions) {
    if (!isScored(q)) continue; // задаци писања се не уносе у укупан збир
    total += q.points;
    earned += scoreExamAnswer(q, answers.get(q.id) ?? "");
  }
  return { earned: round(earned), total: round(total) };
}
