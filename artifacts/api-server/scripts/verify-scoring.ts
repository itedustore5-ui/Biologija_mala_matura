/**
 * Проверава да збирка задатака и бодовање стоје:
 *   1. да су подаци о задацима непротивречни (индекси у опсегу, без дупликата,
 *      слике постоје на диску),
 *   2. да тачан одговор носи поен, а промењен одговор не носи,
 *   3. да у ономе што иде клијенту пре одговора нема тачног одговора.
 *
 * Трећа провера је овде разлог зашто скрипта уопште постоји. Цурење тачног
 * одговора се не види ни на једном екрану — само у мрежном саобраћају — па би
 * иначе прошло непримећено док неко не отвори Network таб.
 *
 * На крају набраја задатке чији тачан одговор још није проверен у решењима
 * збирке 2025/26 (види `AnswerOrigin` у `src/data/types.ts`). То није грешка у
 * подацима, али јесте посао који треба видети без отварања фајлова.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { questions } from "../src/data/questions";
import { AREAS, LEVELS, isScored, type Question } from "../src/data/types";
import { sanitizeQuestion, scoreAnswer } from "../src/lib/scoring";

const IMAGES = resolve(import.meta.dirname, "..", "..", "biologija-kviz", "public", "images");

const problems: string[] = [];
const fail = (q: Question, message: string) =>
  problems.push(`Задатак ${q.id}: ${message}`);

const levelKeys = new Set(LEVELS.map((l) => l.key));
const areaKeys = new Set(AREAS.map((a) => a.key));

const imageMissing = (name: string) => !existsSync(resolve(IMAGES, name));

// ── 1. Структура ───────────────────────────────────────────────────────────
const seen = new Set<number>();
for (const q of questions) {
  if (seen.has(q.id)) fail(q, "број задатка се понавља");
  seen.add(q.id);

  if (!levelKeys.has(q.level)) fail(q, `непознат ниво „${q.level}“`);
  if (!areaKeys.has(q.area)) fail(q, `непозната област „${q.area}“`);
  if (q.points <= 0) fail(q, "број поена мора бити већи од нуле");
  if (!q.question.trim()) fail(q, "нема текста захтева");
  if (!q.explanation.trim()) fail(q, "нема објашњења");
  // Слика која не постоји на екрану изгледа као задатак без цртежа, а не као
  // грешка — ученик би решавао задатак „погледај слику“ без слике.
  if (q.image && imageMissing(q.image)) fail(q, `слика „${q.image}“ не постоји у public/images`);

  switch (q.answerOrigin?.kind) {
    case "solutions-2025":
    case "derived":
    case "exam-key":
      break;
    case "solutions-2019":
      if (!Number.isInteger(q.answerOrigin.task) || q.answerOrigin.task <= 0)
        fail(q, "решења 2019/20: недостаје број задатка у том издању");
      break;
    default:
      fail(q, "није назначено одакле је тачан одговор (answerOrigin)");
  }

  switch (q.type) {
    case "single":
      if (q.options.length < 2) fail(q, "мање од два понуђена одговора");
      if (q.correctAnswer < 0 || q.correctAnswer >= q.options.length)
        fail(q, "тачан одговор показује ван понуђених");
      if (q.optionImages) {
        if (q.optionImages.length !== q.options.length)
          fail(q, "број слика понуђених одговора не одговара броју одговора");
        for (const img of q.optionImages)
          if (imageMissing(img)) fail(q, `слика „${img}“ не постоји у public/images`);
      } else if (q.options.some((o) => !o.trim())) {
        fail(q, "понуђени одговор без текста и без слике");
      }
      break;
    case "multi":
      if (q.correctAnswers.length === 0) fail(q, "нема ниједног тачног одговора");
      if (new Set(q.correctAnswers).size !== q.correctAnswers.length)
        fail(q, "тачан одговор се понавља");
      for (const i of q.correctAnswers)
        if (i < 0 || i >= q.options.length) fail(q, `индекс ${i} је ван понуђених`);
      break;
    case "fill":
      if (q.fields.length === 0) fail(q, "нема поља за допуну");
      for (const f of q.fields)
        if (f.accepted.length === 0) fail(q, `поље „${f.label}“ нема ниједан прихватљив облик`);
      if (q.table && q.table.rows.length * q.table.columns.length !== q.fields.length)
        fail(q, "табела има другачији број кућица него што има поља");
      // Поље са избором: тачан упис мора да се састави од понуђених речи, иначе
      // ученик тачан одговор не може ни да изабере.
      for (const f of q.fields) {
        if (!f.choices) {
          if (f.picks !== undefined) fail(q, `поље „${f.label}“ има више кућица, а нема избор`);
          continue;
        }
        if (f.choices.length < 2) fail(q, `поље „${f.label}“ нуди само један одговор`);
        const picks = f.picks ?? 1;
        const parts = picks > 1 ? f.accepted[0]!.split(", ") : [f.accepted[0]!];
        if (parts.length !== picks)
          fail(q, `поље „${f.label}“: први облик нема ${picks} дела раздвојена зарезом`);
        for (const part of parts)
          if (!f.choices.includes(part)) fail(q, `поље „${f.label}“: „${part}“ није међу понуђенима`);
      }
      if (q.chain) {
        const refs = q.chain.filter((c): c is number => typeof c === "number");
        if (new Set(refs).size !== refs.length) fail(q, "поље се у шеми јавља двапут");
        for (const r of refs) if (r < 0 || r >= q.fields.length) fail(q, `шема показује на поље ${r} којег нема`);
      }
      break;
    case "match":
      if (q.correctPairs.length !== q.leftItems.length)
        fail(q, "број парова не одговара броју ставки леве колоне");
      for (const i of q.correctPairs)
        if (i < 0 || i >= q.rightItems.length) fail(q, `пар ${i} показује ван десне колоне`);
      if (q.extraRight && q.rightItems.length <= q.leftItems.length)
        fail(q, "означено је да има вишка, а десна колона није дужа");
      break;
    case "order": {
      for (const g of q.prefilled ?? [])
        if (q.correctOrder[g.item] !== g.position)
          fail(q, `попуњено поље ${g.position} не одговара тачном редоследу`);
      const expected = [...Array(q.items.length)].map((_, i) => i + 1);
      const sorted = [...q.correctOrder].sort((a, b) => a - b);
      if (q.correctOrder.length !== q.items.length || sorted.some((v, i) => v !== expected[i]))
        fail(q, "редослед мора бити пермутација позиција 1..н");
      break;
    }
    case "tf":
      if (q.correct.length !== q.statements.length)
        fail(q, "број тачних вредности не одговара броју тврдњи");
      break;
    case "grid":
      if (q.correctCells.length !== q.rows.length)
        fail(q, "број редова у тачном одговору не одговара броју редова табеле");
      q.correctCells.forEach((cols, row) => {
        if (new Set(cols).size !== cols.length) fail(q, `ред ${row + 1}: колона се понавља`);
        for (const c of cols)
          if (c < 0 || c >= q.columns.length) fail(q, `ред ${row + 1}: колона ${c} не постоји`);
      });
      if (q.correctCells.every((cols) => cols.length === 0))
        fail(q, "у табели није означен ниједан кружић");
      break;
    case "pick":
      if (q.correctTokens.length === 0) fail(q, "нема означених делова текста");
      for (const i of q.correctTokens)
        if (i < 0 || i >= q.tokens.length) fail(q, `означен део ${i} не постоји`);
      break;
    case "open":
      if (!q.acceptable.trim()) fail(q, "нема модела прихватљивог одговора");
      break;
  }
}

// ── 1б. Мешање писама ──────────────────────────────────────────────────────
// Текст који види ученик мора бити ћирилички. Латинично слово усред ћириличке
// речи је увек грешка у куцању, а на екрану се готово не примећује: „прште“ и
// „пršte“ изгледају скоро исто, а поређење одговора их разликује.
// Провера тражи слово из *било ког* другог писма, не само латинице. Речи које
// су целе латиничне (ознаке X и Y, јединица cm) нису мешане и пролазе.
const isLetter = (ch: string) => /\p{L}/u.test(ch);
const isCyrillic = (ch: string) => /\p{Script=Cyrillic}/u.test(ch);

function checkScript(q: Question, label: string, value: string) {
  for (const word of value.split(/[\s ]+/)) {
    if (![...word].some(isCyrillic)) continue;
    const stray = [...word].find((ch) => isLetter(ch) && !isCyrillic(ch));
    if (stray) {
      fail(q, `${label}: реч „${word}“ меша ћирилицу и слово „${stray}“ из другог писма`);
    }
  }
}

for (const q of questions) {
  checkScript(q, "захтев", q.question);
  checkScript(q, "објашњење", q.explanation);
  if (q.passage) checkScript(q, "увод", q.passage);
  if (q.hint) checkScript(q, "напомена", q.hint);
  if (q.type === "single" || q.type === "multi")
    q.options.forEach((o, i) => checkScript(q, `одговор ${i + 1}`, o));
  if (q.type === "pick") q.tokens.forEach((t, i) => checkScript(q, `део ${i + 1}`, t));
  if (q.type === "fill")
    q.fields.forEach((f) => f.choices?.forEach((c) => checkScript(q, `избор у пољу „${f.label}“`, c)));
  if (q.type === "tf") q.statements.forEach((s, i) => checkScript(q, `тврдња ${i + 1}`, s));
  if (q.type === "match") {
    q.leftItems.forEach((t, i) => checkScript(q, `лева ставка ${i + 1}`, t));
    q.rightItems.forEach((t, i) => checkScript(q, `десна ставка ${i + 1}`, t));
  }
  if (q.type === "grid") {
    q.rows.forEach((t, i) => checkScript(q, `ред ${i + 1}`, t));
    q.columns.forEach((t, i) => checkScript(q, `колона ${i + 1}`, t));
  }
  if (q.type === "order") q.items.forEach((t, i) => checkScript(q, `ставка ${i + 1}`, t));
  if (q.type === "fill") {
    q.fields.forEach((f, i) => {
      checkScript(q, `поље ${i + 1}`, f.label);
      f.accepted.forEach((a) => checkScript(q, `прихватљив одговор ${i + 1}`, a));
    });
    q.table?.rows.forEach((t, i) => checkScript(q, `ред табеле ${i + 1}`, t));
    q.table?.columns.forEach((t, i) => checkScript(q, `колона табеле ${i + 1}`, t));
  }
  if (q.type === "open") checkScript(q, "модел одговора", q.acceptable);
}

// ── 2. Бодовање ────────────────────────────────────────────────────────────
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

for (const q of questions) {
  if (!isScored(q)) {
    if (scoreAnswer(q, "било шта")) fail(q, "задатак који се не бодује добио је поен");
    continue;
  }

  const correct = correctAnswerFor(q);
  if (correct === null) continue;
  if (!scoreAnswer(q, correct)) fail(q, "тачан одговор није признат");
  if (scoreAnswer(q, "")) fail(q, "празан одговор је признат као тачан");

  // Сваки прихватљив облик мора стварно да прође, не само први — облик који
  // нормализација покварила (нпр. тачка на крају „0,1.“) тихо би остао мртав.
  if (q.type === "fill") {
    q.fields.forEach((field, i) => {
      for (const variant of field.accepted) {
        const answer = q.fields.map((f, j) => (j === i ? variant : f.accepted[0])).join("|");
        if (!scoreAnswer(q, answer)) fail(q, `облик „${variant}“ у пољу ${i + 1} није признат`);
      }
    });
  }

  // Промењен одговор не сме да прође. Свака грана мења одговор на начин који
  // за тај тип задатка сигурно даје нешто друго.
  let wrong: string | null = null;
  if (q.type === "single") {
    wrong = String((q.correctAnswer + 1) % q.options.length);
  } else if (q.type === "multi") {
    const unused = q.options.map((_, i) => i).find((i) => !q.correctAnswers.includes(i));
    wrong = unused === undefined ? null : [...q.correctAnswers, unused].join(",");
  } else if (q.type === "tf") {
    wrong = q.correct.map((v) => (v ? "N" : "T")).join(",");
  } else if (q.type === "pick" && q.correctTokens.length < q.tokens.length) {
    const unused = q.tokens.map((_, i) => i).find((i) => !q.correctTokens.includes(i));
    wrong = [...q.correctTokens, unused!].join(",");
  } else if (q.type === "match" && q.rightItems.length > 1) {
    wrong = q.correctPairs
      .map((v, i) => (i === 0 ? (v + 1) % q.rightItems.length : v))
      .join(",");
  } else if (q.type === "order" && q.items.length > 1) {
    const flipped = [...q.correctOrder];
    [flipped[0], flipped[1]] = [flipped[1]!, flipped[0]!];
    wrong = flipped.join(",");
  } else if (q.type === "grid") {
    // Обојен један кружић вишка — у пољу које у тачном одговору остаје празно.
    const cells = new Set(correct.split(",").filter(Boolean));
    let extra: string | null = null;
    for (let r = 0; r < q.rows.length && extra === null; r++)
      for (let c = 0; c < q.columns.length && extra === null; c++)
        if (!cells.has(`${r}-${c}`)) extra = `${r}-${c}`;
    wrong = extra === null ? null : [...cells, extra].join(",");
  } else if (q.type === "fill") {
    wrong = q.fields.map(() => "нетачно").join("|");
  }
  if (wrong !== null && wrong !== correct && scoreAnswer(q, wrong))
    fail(q, "нетачан одговор је признат као тачан");
}

// ── 3. Цурење тачног одговора ──────────────────────────────────────────────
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

for (const q of questions) {
  const sanitized = sanitizeQuestion(q) as Record<string, unknown>;
  for (const key of FORBIDDEN_KEYS) {
    if (key in sanitized) fail(q, `поље „${key}“ стиже клијенту пре одговора`);
  }

  // Списак за избор се прескаче: тачан упис је у њему намерно, међу осталим
  // речима, као што је и у књизи.
  const serialized = JSON.stringify(
    q.type === "fill"
      ? { ...sanitized, fields: q.fields.map((f) => ({ label: f.label })) }
      : sanitized,
  );
  // Текст тачног одговора не сме да се појави ни као вредност неког другог
  // поља — на пример у објашњењу залуталом у `question`.
  if (q.type === "fill") {
    for (const field of q.fields) {
      for (const variant of field.accepted) {
        if (variant.length > 3 && serialized.includes(`"${variant}"`))
          fail(q, `прихватљив одговор „${variant}“ стиже клијенту`);
      }
    }
  }
  if (q.type === "open" && serialized.includes(q.acceptable.slice(0, 40)))
    fail(q, "модел одговора стиже клијенту пре одговора");
}

// ── Извештај ───────────────────────────────────────────────────────────────
const scoredCount = questions.filter(isScored).length;
console.log(`Задатака у збирци: ${questions.length} (бодује се ${scoredCount}).`);
for (const level of LEVELS) {
  const inLevel = questions.filter((q) => q.level === level.key);
  const parts = AREAS.map((area) => {
    const n = inLevel.filter((q) => q.area === area.key).length;
    return `${area.label}: ${n}`;
  });
  console.log(`  ${level.label} (${inLevel.length}) — ${parts.join(", ")}`);
}

const byOrigin = (kind: string) =>
  questions.filter((q) => q.answerOrigin?.kind === kind).sort((a, b) => a.id - b.id);
const derived = byOrigin("derived");
console.log("\nОдакле су тачни одговори:");
console.log(`  решења збирке 2025/26:              ${byOrigin("solutions-2025").length}`);
console.log(`  решења издања 2019/20 (исти задатак): ${byOrigin("solutions-2019").length}`);
console.log(`  изведено, чека проверу:             ${derived.length}`);

if (derived.length > 0) {
  console.log("\nЧекају проверу у решењима 2025/26:");
  console.log(`  ${derived.map((q) => q.id).join(", ")}`);
  const doubtful = derived.filter((q) => q.answerOrigin.kind === "derived" && q.answerOrigin.doubt);
  if (doubtful.length > 0) {
    console.log("\nОд тога спорно — проверити пре него што ученици почну:");
    for (const q of doubtful)
      if (q.answerOrigin.kind === "derived") console.log(`  ${q.id}. ${q.answerOrigin.doubt}`);
  }
}

if (problems.length > 0) {
  console.error(`\nНађено ${problems.length} проблема:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

console.log("\nСве провере су прошле.");
