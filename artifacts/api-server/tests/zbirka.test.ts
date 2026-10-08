/**
 * Провере над правом збирком (свих 120 задатака), не над измишљеним
 * примерима: да сваки упис тачног одговора носи поен и да ниједан тачан
 * одговор не стигне клијенту пре предаје.
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { questions, questionById } from "../src/data/questions";
import { isScored, type Question } from "../src/data/types";
import { revealQuestion, sanitizeQuestion, scoreAnswer } from "../src/lib/scoring";

const answerFor = (q: Question): string => {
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
    case "open":
      return "";
  }
};

describe("збирка", () => {
  test("120 задатака, бројеви 1–120 без рупа и понављања", () => {
    const ids = questions.map((q) => q.id).sort((a, b) => a - b);
    assert.deepEqual(ids, Array.from({ length: 120 }, (_, i) => i + 1));
  });

  test("тачан одговор сваког задатка носи поен", () => {
    const failed = questions.filter((q) => isScored(q) && !scoreAnswer(q, answerFor(q)));
    assert.deepEqual(failed.map((q) => q.id), []);
  });

  test("празан одговор ниједног задатка не носи поен", () => {
    const passed = questions.filter((q) => scoreAnswer(q, ""));
    assert.deepEqual(passed.map((q) => q.id), []);
  });

  test("ученик који куца латиницом добија исто", () => {
    const answers: [number, string][] = [
      [1, "rast|ishrana|disanje|izlučivanje|razmnožavanje"],
      [9, "seme|stablo|list|cvet|koren|plod"],
      [18, "dezoksiribonukleinska kiselina|DNK"],
      [21, "jajna ćelija, spermatozoid|zigot|razviće|organizam"],
    ];
    for (const [id, answer] of answers) {
      assert.equal(scoreAnswer(questionById(id)!, answer), true, `задатак ${id}`);
    }
  });

  test("тачан одговор не стиже клијенту пре предаје — претражује се цео JSON", () => {
    const forbidden = [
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
    const json = JSON.stringify(questions.map(sanitizeQuestion));
    for (const key of forbidden) {
      assert.equal(json.includes(`"${key}"`), false, `поље „${key}“ је у одговору`);
    }
    // Ни вредност тачног одговора не сме да залута у неко друго поље истог
    // задатка. Тражи се по задатку: „исхрана“ је тачан упис у задатку 1, а
    // понуђени одговор у задатку 28 — то није цурење.
    for (const q of questions) {
      if (q.type !== "fill") continue;
      const own = JSON.stringify(sanitizeQuestion(q));
      for (const f of q.fields)
        for (const v of f.accepted)
          if (v.length > 3)
            assert.equal(own.includes(`"${v}"`), false, `задатак ${q.id}: „${v}“ је у одговору`);
    }
  });

  test("после предаје стиже тачан одговор и објашњење", () => {
    const revealed = revealQuestion(questionById(112)!);
    assert.deepEqual(revealed.correctCells, [[3], [], [0], [2], [1]]);
    assert.ok(revealed.explanation.length > 0);
  });
});
