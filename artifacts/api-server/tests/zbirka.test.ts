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
    // понуђени одговор у задатку 28 — то није цурење. Списак за избор
    // (`choices`) се прескаче: тачан упис је у њему намерно, међу осталим
    // речима, као што је и у књизи.
    for (const q of questions) {
      if (q.type !== "fill") continue;
      const sanitized = sanitizeQuestion(q);
      const own = JSON.stringify({
        ...sanitized,
        fields: sanitized.fields?.map((f) => ({ label: f.label, picks: f.picks })),
      });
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

// ── Као у књизи ───────────────────────────────────────────────────────────
// Збирка 2025/26 са решењима (стране 155–163) скенирана је у децембру 2026.
// Ове провере чувају оно што је тада утврђено: текст и тачни одговори стоје
// како су у књизи, а где књига сама даје речи или бројеве, ученик бира, не
// куца.
describe("као у књизи", () => {
  test("сваки тачан одговор проверен је у решењима збирке 2025/26", () => {
    const unchecked = questions
      .filter((q) => q.answerOrigin.kind !== "solutions-2025")
      .map((q) => q.id);
    assert.deepEqual(unchecked, []);
  });

  test("текст стоји како је у књизи, и са штампарским грешкама", () => {
    assert.match(questionById(42)!.question, /у питању\?\./);
    assert.match(questionById(118)!.question, /осећа коцентрисано/);
  });

  test("задатак 74 има цртеж орке и ајкуле", () => {
    assert.equal(questionById(74)!.image, "zadatak-074.png");
  });

  test("задаци 1, 9, 21 и 100 решавају се избором, без куцања", () => {
    for (const id of [1, 9, 21, 100]) {
      const q = questionById(id)!;
      assert.equal(q.type, "fill");
      if (q.type === "fill") assert.ok(q.fields.every((f) => f.choices), `задатак ${id}`);
    }
    // Бројеви у правоугаоницима се бирају; „____ енергију“ у књизи нема
    // понуђене речи, па се куца.
    const q57 = questionById(57)!;
    if (q57.type === "fill") {
      assert.deepEqual(q57.fields.map((f) => Boolean(f.choices)), [true, true, false]);
    }
  });

  test("тачан одговор поља са избором саставља се од понуђених речи", () => {
    for (const q of questions) {
      if (q.type !== "fill") continue;
      for (const f of q.fields) {
        if (!f.choices) continue;
        // Један понуђени одговор био би сам тачан одговор — то није избор.
        assert.ok(f.choices.length >= 2, `задатак ${q.id}: само један понуђени одговор`);
        const picks = f.picks ?? 1;
        const parts = picks > 1 ? f.accepted[0]!.split(", ") : [f.accepted[0]!];
        assert.equal(parts.length, picks, `задатак ${q.id}, поље „${f.label}“`);
        for (const p of parts) {
          assert.ok(f.choices.includes(p), `задатак ${q.id}: „${p}“ није међу понуђенима`);
        }
      }
    }
  });

  test("две кућице за два појма: редослед није битан, исти појам двапут није тачно", () => {
    const q21 = questionById(21)!;
    const rest = "зигот|развиће|организам";
    assert.equal(scoreAnswer(q21, `јајна ћелија, сперматозоид|${rest}`), true);
    assert.equal(scoreAnswer(q21, `сперматозоид, јајна ћелија|${rest}`), true);
    assert.equal(scoreAnswer(q21, `сперматозоид, сперматозоид|${rest}`), false);
    const q57 = questionById(57)!;
    assert.equal(scoreAnswer(q57, "4, 1|3, 2|Сунчеву"), true);
    assert.equal(scoreAnswer(q57, "1, 1|2, 3|Сунчеву"), false);
  });

  test("поља која су у књизи већ попуњена одговарају тачном редоследу", () => {
    const withGiven = questions.filter((q) => q.type === "order" && q.prefilled);
    assert.deepEqual(
      withGiven.map((q) => q.id).sort((a, b) => a - b),
      [5, 72, 94],
    );
    for (const q of withGiven) {
      if (q.type !== "order") continue;
      for (const g of q.prefilled!) {
        assert.equal(q.correctOrder[g.item], g.position, `задатак ${q.id}`);
      }
    }
  });

  test("клијент добија понуђене речи и попуњена поља, али не и тачан одговор", () => {
    const s1 = sanitizeQuestion(questionById(1)!);
    assert.ok(s1.fields?.every((f) => Array.isArray(f.choices)));
    assert.ok(!JSON.stringify(s1).includes("accepted"));
    const s5 = sanitizeQuestion(questionById(5)!);
    assert.deepEqual(s5.prefilled, [{ position: 1, item: 1 }]);
    assert.equal(s5.slots, "box");
    assert.ok(!("correctOrder" in s5));
    assert.equal(sanitizeQuestion(questionById(53)!).slots, "circle");
  });

  test("шеме из задатака 21 и 57 цртају се као у књизи, са кућицама редом", () => {
    const q21 = questionById(21)!;
    const q57 = questionById(57)!;
    assert.ok(q21.type === "fill" && q57.type === "fill");
    if (q21.type !== "fill" || q57.type !== "fill") return;
    assert.deepEqual(q21.chain, [0, 1, 2, 3]);
    assert.deepEqual(q57.chain, [0, "ХЛОРОПЛАСТ", 1]);
    assert.deepEqual(sanitizeQuestion(q57).chain, [0, "ХЛОРОПЛАСТ", 1]);
    for (const q of questions) {
      if (q.type !== "fill" || !q.chain) continue;
      const refs = q.chain.filter((c): c is number => typeof c === "number");
      assert.equal(new Set(refs).size, refs.length, `задатак ${q.id}: поље двапут у шеми`);
      for (const r of refs) assert.ok(r >= 0 && r < q.fields.length, `задатак ${q.id}: нема поља ${r}`);
    }
  });
});
