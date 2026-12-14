/**
 * Бодовање вежбања и испита: за сваки тип задатка тачан, нетачан и ивични
 * случај. Бодовање је једино место где се одлучује шта је тачно — грешка овде
 * учи ученика погрешно пред испит који полаже једном.
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Question } from "../src/data/types";
import { normalizeText, scoreAnswer } from "../src/lib/scoring";
import { scoreExamAnswer } from "../src/lib/exam-scoring";

// Заједничка поља модела; сваки тест дописује само оно што је његово.
const base = {
  id: 9001,
  level: "osnovni",
  area: "osobine",
  points: 1,
  question: "проба",
  explanation: "проба",
  answerOrigin: { kind: "derived" },
} as const;

const q = (fields: Record<string, unknown>) => ({ ...base, ...fields }) as unknown as Question;

describe("normalizeText", () => {
  test("мала слова, сажети размаци, без тачке на крају", () => {
    assert.equal(normalizeText("  Сунчеву   ЕНЕРГИЈУ. "), "сунчеву енергију");
  });
  test("латиница се пресловљава у ћирилицу", () => {
    assert.equal(normalizeText("Imenica"), normalizeText("именица"));
    assert.equal(normalizeText("razmnožavanje"), "размножавање");
  });
  test("ивични: двословни гласови и знакови који нису српска латиница", () => {
    assert.equal(normalizeText("Ljubičica, njiva, džep, Đak"), "љубичица, њива, џеп, ђак");
    // X и Y нису слова српске латинице — ознаке хромозома остају какве јесу.
    assert.equal(normalizeText("XY"), "xy");
  });
});

describe("single", () => {
  const s = q({ type: "single", options: ["а", "б", "в"], correctAnswer: 1 });
  test("тачан", () => assert.equal(scoreAnswer(s, "1"), true));
  test("нетачан", () => assert.equal(scoreAnswer(s, "0"), false));
  test("ивични: празно, размаци и нешто што није број", () => {
    assert.equal(scoreAnswer(s, ""), false);
    assert.equal(scoreAnswer(s, "   "), false);
    assert.equal(scoreAnswer(s, "б"), false);
  });
});

describe("multi", () => {
  const m = q({ type: "multi", options: ["а", "б", "в", "г"], correctAnswers: [0, 2] });
  test("тачан, било којим редом", () => {
    assert.equal(scoreAnswer(m, "0,2"), true);
    assert.equal(scoreAnswer(m, "2,0"), true);
  });
  test("нетачан: недостаје једна ставка", () => assert.equal(scoreAnswer(m, "0"), false));
  test("ивични: обојено све понуђено не пролази", () =>
    assert.equal(scoreAnswer(m, "0,1,2,3"), false));
});

describe("fill", () => {
  const f = q({
    type: "fill",
    fields: [
      { label: "прво", accepted: ["раст"] },
      { label: "друго", accepted: ["1, 4", "4, 1"] },
    ],
  });
  test("тачан", () => assert.equal(scoreAnswer(f, "раст|1, 4"), true));
  test("нетачан", () => assert.equal(scoreAnswer(f, "развој|1, 4"), false));
  test("ивични: латиница, велика слова, тачка и други редослед", () =>
    assert.equal(scoreAnswer(f, " Rast. |4, 1"), true));
  test("ивични: погрешан број поља", () => assert.equal(scoreAnswer(f, "раст"), false));
});

describe("match", () => {
  const m = q({
    type: "match",
    leftItems: ["а", "б", "в"],
    rightItems: ["1", "2"],
    correctPairs: [0, 1, 1],
  });
  test("тачан", () => assert.equal(scoreAnswer(m, "0,1,1"), true));
  test("нетачан", () => assert.equal(scoreAnswer(m, "0,1,0"), false));
  test("ивични: ред без избора", () => assert.equal(scoreAnswer(m, "0,1"), false));
});

describe("order", () => {
  // Ставке А–Д, тачан редослед Б – А – Г – В – Д (задатак 5).
  const o = q({ type: "order", items: ["А", "Б", "В", "Г", "Д"], correctOrder: [2, 1, 4, 3, 5] });
  test("тачан", () => assert.equal(scoreAnswer(o, "2,1,4,3,5"), true));
  test("нетачан: две ставке замењене", () => assert.equal(scoreAnswer(o, "1,2,4,3,5"), false));
  test("ивични: ставке редом како стоје у књизи не носе поен", () =>
    assert.equal(scoreAnswer(o, "1,2,3,4,5"), false));
});

describe("tf", () => {
  const t = q({ type: "tf", statements: ["а", "б", "в"], correct: [true, false, true] });
  test("тачан", () => assert.equal(scoreAnswer(t, "T,N,T"), true));
  test("нетачан", () => assert.equal(scoreAnswer(t, "T,T,T"), false));
  test("ивични: мала слова пролазе, тврдња без одговора не", () => {
    assert.equal(scoreAnswer(t, "t,n,t"), true);
    assert.equal(scoreAnswer(t, "T,N"), false);
  });
});

describe("grid", () => {
  // Као задатак 112: у другом реду не треба обојити ништа.
  const g = q({
    type: "grid",
    rows: ["а", "б", "в"],
    columns: ["1", "2", "3"],
    correctCells: [[2], [], [0, 1]],
  });
  test("тачан, било којим редом", () => {
    assert.equal(scoreAnswer(g, "0-2,2-0,2-1"), true);
    assert.equal(scoreAnswer(g, "2-1,0-2,2-0"), true);
  });
  test("нетачан: недостаје поље", () => assert.equal(scoreAnswer(g, "0-2,2-0"), false));
  test("ивични: обојен кружић у реду који мора остати празан", () =>
    assert.equal(scoreAnswer(g, "0-2,1-0,2-0,2-1"), false));
  test("испит: пола бода само кад кључ то предвиђа, и без иједног нетачног", () => {
    // Први и трећи ред тачни, други погрешан — званични кључ тада даје 0.
    assert.equal(scoreExamAnswer({ ...g, halfCredit: 1 } as Question, "0-2,1-0,2-0,2-1"), 0);
    assert.equal(scoreExamAnswer({ ...g, halfCredit: 1 } as Question, "0-2"), 0.5);
    assert.equal(scoreExamAnswer(g, "0-2"), 0);
    assert.equal(scoreExamAnswer(g, "0-2,2-0,2-1"), 1);
  });
});

describe("pick", () => {
  const p = q({ type: "pick", tokens: ["а", "б", "в", "г"], correctTokens: [1, 3] });
  test("тачан", () => assert.equal(scoreAnswer(p, "3,1"), true));
  test("нетачан", () => assert.equal(scoreAnswer(p, "1,2"), false));
  test("ивични: цео текст означен", () => assert.equal(scoreAnswer(p, "0,1,2,3"), false));
});

describe("open", () => {
  const o = q({ type: "open", acceptable: "модел одговора" });
  test("не бодује се ни кад се упише модел одговора", () =>
    assert.equal(scoreAnswer(o, "модел одговора"), false));
  test("не бодује се ни празно", () => assert.equal(scoreAnswer(o, ""), false));
  test("ивични: не носи ни делимичне поене на испиту", () =>
    assert.equal(scoreExamAnswer(o, "било шта"), 0));
});

/**
 * Бодовање теста са завршног испита по званичном кључу: сваки задатак носи
 * највише 1 бод, а 0,5 бода само у задацима где кључ каже „два тачна одговора
 * и ниједан нетачан – 0,5 бодова“ (`halfCredit`: колико тачних ставки треба).
 */
describe("испит по званичном кључу", () => {
  // Као задатак 14 из 2026: три реда, у сваком један кружић.
  const m = q({
    type: "match",
    leftItems: ["маслачци", "сунцокрети", "јато риба"],
    rightItems: ["групни", "правилан", "случајан"],
    correctPairs: [2, 1, 0],
    halfCredit: 2,
  });
  test("тачан: три реда тачна — 1 бод", () => assert.equal(scoreExamAnswer(m, "2,1,0"), 1));
  test("два тачна и ниједан нетачан — 0,5", () => assert.equal(scoreExamAnswer(m, "2,1,-1"), 0.5));
  test("ивични: два тачна и један нетачан — 0, не 0,5", () =>
    assert.equal(scoreExamAnswer(m, "2,1,2"), 0));
  test("један тачан — 0", () => assert.equal(scoreExamAnswer(m, "2,-1,-1"), 0));

  // Као задатак 11 из 2025: четири тврдње, тачне две.
  const multi = q({ type: "multi", options: ["1", "2", "3", "4"], correctAnswers: [1, 3], halfCredit: 1 });
  test("вишеструки: један тачан и ниједан нетачан — 0,5", () =>
    assert.equal(scoreExamAnswer(multi, "3"), 0.5));
  test("вишеструки: један тачан и један нетачан — 0", () =>
    assert.equal(scoreExamAnswer(multi, "3,0"), 0));
  test("вишеструки без пола бода у кључу: делимично тачно — 0", () =>
    assert.equal(scoreExamAnswer({ ...multi, halfCredit: undefined } as Question, "3"), 0));

  // Као задатак 8 из 2024: четири тврдње тачно/нетачно.
  const tf = q({ type: "tf", statements: ["а", "б", "в", "г"], correct: [false, true, true, false], halfCredit: 3 });
  test("тачно/нетачно: три тачна, четврта без одговора — 0,5", () =>
    assert.equal(scoreExamAnswer(tf, "N,T,T,"), 0.5));
  test("тачно/нетачно: три тачна и један нетачан — 0", () =>
    assert.equal(scoreExamAnswer(tf, "N,T,T,T"), 0));
  test("тачно/нетачно: све тачно — 1", () => assert.equal(scoreExamAnswer(tf, "N,T,T,N"), 1));

  test("једноструки избор нема пола бода", () => {
    const single = q({ type: "single", options: ["а", "б"], correctAnswer: 1 });
    assert.equal(scoreExamAnswer(single, "1"), 1);
    assert.equal(scoreExamAnswer(single, "0"), 0);
    assert.equal(scoreExamAnswer(single, ""), 0);
  });
});
