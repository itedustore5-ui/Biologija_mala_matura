import { useMemo } from "react";
import type { Question, Revealed } from "@/lib/api";

/**
 * Приказ једног задатка.
 *
 * Изглед прати збирку: одговори стоје иза празних кружића које ученик „боји“,
 * повезивање је табела са кружићима у пољима. Ученик који вежба из књиге и
 * решава овде види исти задатак, па не мора да преводи једно у друго.
 *
 * Деца задатке решавају на телефону, па свака табела на уском екрану (испод
 * 640px) постаје низ картица: ред табеле је картица, а колоне су дугмад са
 * кружићем. Садржај и избор су исти као у књизи; нема хоризонталног
 * скроловања, а свака површина за додир има бар 44px.
 *
 * Иста компонента ради и док се решава и у прегледу решења; разлика је у томе
 * што у прегледу стиже `reveal`. Клијент нигде не одлучује шта је тачно —
 * `correct` долази са сервера.
 */

type Props = {
  index: number;
  question: Question;
  answer: string;
  onChange: (value: string) => void;
  reveal?: Revealed;
  correct?: boolean;
  earnedPoints?: number;
  /** Сопствена оцена за задатке писања; null док ученик не одлучи. */
  selfMark?: boolean | null;
  onSelfMark?: (correct: boolean) => void;
};

const parse = (answer: string) =>
  answer
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p !== "")
    .map(Number);

/**
 * Код `pick` задатака жетони већ исписују цео текст, па би одломак изнад њих
 * приказао исту реченицу двапут — ученик тражи где је разлика, а разлике нема.
 * Одломак остаје само кад носи нешто чега у жетонима нема (увод, наслов).
 */
function showPassage(question: Question): boolean {
  if (!question.passage) return false;
  if (question.type !== "pick") return true;
  const flat = (s: string) => s.replace(/\s+/g, " ").trim();
  return flat(question.tokens?.join(" ") ?? "") !== flat(question.passage);
}

/**
 * Подебљано као у збирци: текст између две звездице (`**не живи**`). Збирка
 * тако истиче негације, а ученик који превиди „не“ решава други задатак.
 */
function Rich({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return <>{parts.map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))}</>;
}

/** Текст дугмета или ставке без звездица подебљања — за натписе приступачности. */
const plain = (text: string) => text.replace(/\*\*/g, "");

type CircleState = "empty" | "filled" | "correct" | "wrong";

/** Поља табеле (`grid`) као „ред-колона“, поређана да исти избор увек да исти стринг. */
const cellKey = (row: number, col: number) => `${row}-${col}`;
const byCell = (a: string, b: string) => {
  const [ar, ac] = a.split("-").map(Number);
  const [br, bc] = b.split("-").map(Number);
  return ar! - br! || ac! - bc!;
};

/** Кружић какав стоји у збирци: празан обод који се боји. */
function Circle({ state, size = 18 }: { state: CircleState; size?: number }) {
  const cls =
    state === "correct"
      ? "border-emerald-500 bg-emerald-500"
      : state === "wrong"
        ? "border-rose-500 bg-rose-500"
        : state === "filled"
          ? "border-foreground bg-foreground"
          : "border-muted-foreground/70";

  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 rounded-full border-2 ${cls}`}
    />
  );
}

/** Стање кружића: пре предаје прати избор, после предаје тачност. */
function circleState(chosen: boolean, isCorrect: boolean, locked: boolean): CircleState {
  if (!locked) return chosen ? "filled" : "empty";
  if (isCorrect) return "correct";
  if (chosen) return "wrong";
  return "empty";
}

/**
 * Табела са кружићем у сваком пољу: повезивање, `grid` и тачно/нетачно.
 *
 * На ширем екрану је табела као у књизи; кружић је мали, али дугме око њега
 * има 44px. На уском екрану ред табеле је картица, а колоне су дугмад са
 * кружићем и натписом колоне — табела са пет-шест колона на 320px не стаје
 * без скроловања, а скроловање у страну дете на телефону не примећује.
 */
function ChoiceTable({
  rows,
  columns,
  corner,
  isChosen,
  isExpected,
  onPick,
  locked,
}: {
  rows: string[];
  columns: string[];
  /** Натпис изнад прве колоне (нпр. „Тврдња“); у књизи је поље најчешће празно. */
  corner?: string;
  isChosen: (row: number, col: number) => boolean;
  isExpected: (row: number, col: number) => boolean;
  onPick: (row: number, col: number) => void;
  locked: boolean;
}) {
  const state = (r: number, c: number) => circleState(isChosen(r, c), isExpected(r, c), locked);

  return (
    <>
      <table className="hidden w-full border-collapse text-[15px] sm:table">
        <thead>
          <tr className="text-sm">
            <th className="border border-border px-3 py-2 text-left font-medium">{corner ?? ""}</th>
            {columns.map((column, c) => (
              <th key={c} className="border border-border px-2 py-2 font-medium">
                <Rich text={column} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              <td className="border border-border px-3 py-2 leading-relaxed">
                <Rich text={row} />
              </td>
              {columns.map((column, c) => (
                <td key={c} className="border border-border p-0 text-center">
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => onPick(r, c)}
                    aria-label={`${plain(row)} — ${plain(column)}`}
                    aria-pressed={isChosen(r, c)}
                    className="inline-flex h-11 w-11 items-center justify-center disabled:cursor-default"
                  >
                    <Circle state={state(r, c)} />
                  </button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="space-y-3 sm:hidden">
        {rows.map((row, r) => (
          <div key={r} className="rounded-lg border border-border px-3 py-2.5">
            <p className="text-[15px] leading-relaxed">
              <Rich text={row} />
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {columns.map((column, c) => (
                <button
                  key={c}
                  type="button"
                  disabled={locked}
                  onClick={() => onPick(r, c)}
                  aria-label={`${plain(row)} — ${plain(column)}`}
                  aria-pressed={isChosen(r, c)}
                  className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg border border-border px-3 text-[15px] disabled:cursor-default"
                >
                  <Circle state={state(r, c)} />
                  <Rich text={column} />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export function QuestionView({
  index,
  question,
  answer,
  onChange,
  reveal,
  correct,
  earnedPoints,
  selfMark,
  onSelfMark,
}: Props) {
  const locked = reveal !== undefined;
  const selected = useMemo(() => parse(answer), [answer]);

  // Задатке писања сервер не бодује, па исход прати сопствену оцену.
  const outcome = question.scored ? correct : (selfMark ?? undefined);

  return (
    <article className="rounded-xl border border-border bg-card p-4 sm:p-6">
      <header className="mb-4 flex items-start gap-3">
        <span className="text-lg font-semibold tabular-nums">{index}.</span>
        <div className="min-w-0 flex-1">
          <p className="whitespace-pre-line text-[15px] leading-relaxed">
            <Rich text={question.question} />
          </p>
          {question.hint ? (
            <p className="mt-1 text-sm text-muted-foreground">{question.hint}</p>
          ) : null}
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
          {earnedPoints !== undefined
            ? `${earnedPoints}/${question.points}`
            : locked && outcome !== undefined
              ? `${outcome ? question.points : 0}/${question.points}`
              : `${question.points} поен${question.points === 1 ? "" : "а"}`}
        </span>
      </header>

      {question.image ? (
        <img
          src={`/images/${question.image}`}
          alt="Прилог уз задатак"
          className="mx-auto mb-4 block h-auto max-h-[26rem] w-auto max-w-full rounded-lg border border-border bg-white"
        />
      ) : null}

      {showPassage(question) ? (
        <blockquote className="mb-4 whitespace-pre-line border-l-2 border-border pl-4 text-[15px] leading-relaxed">
          {question.passage}
        </blockquote>
      ) : null}

      {question.source ? (
        <p className="mb-4 text-right text-sm italic text-muted-foreground">
          ({question.source})
        </p>
      ) : null}

      <Body
        question={question}
        answer={answer}
        selected={selected}
        onChange={onChange}
        locked={locked}
        reveal={reveal}
      />

      {reveal ? (
        <Reveal
          question={question}
          reveal={reveal}
          selfMark={selfMark}
          onSelfMark={onSelfMark}
        />
      ) : null}
    </article>
  );
}

/** Поље за упис: 17px, јер iOS зумира страну при фокусу на ситнијем тексту. */
const INPUT =
  "min-h-11 w-full border-0 border-b border-muted-foreground/60 bg-transparent px-1 text-[17px] outline-none focus:border-foreground disabled:opacity-70";

function Body({
  question,
  answer,
  selected,
  onChange,
  locked,
  reveal,
}: {
  question: Question;
  answer: string;
  selected: number[];
  onChange: (v: string) => void;
  locked: boolean;
  reveal?: Revealed;
}) {
  switch (question.type) {
    // ── Обој кружић испред тачног одговора ────────────────────────────────
    case "single":
    case "multi": {
      const multi = question.type === "multi";
      const images = question.optionImages;

      // Понуђени одговори су цртежи (графици, кружнице): кружић стоји испод
      // цртежа, као у збирци — „обој кружић испод тачног одговора“.
      if (!multi && images && images.length > 0) {
        return (
          <div className="flex flex-wrap gap-3">
            {(question.options ?? []).map((option, i) => {
              const chosen = selected[0] === i;
              const isCorrect = reveal?.correctAnswer === i;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={locked}
                  onClick={() => onChange(String(i))}
                  aria-label={option || `Цртеж ${i + 1}`}
                  aria-pressed={chosen}
                  className="flex w-[calc(50%-0.375rem)] flex-col items-center justify-between gap-2 rounded-lg border border-border p-2 disabled:cursor-default sm:w-auto sm:flex-1"
                >
                  <img
                    src={`/images/${images[i]}`}
                    alt={option || `Цртеж ${i + 1}`}
                    className="w-full rounded bg-white"
                  />
                  {option ? <span className="text-sm">{option}</span> : null}
                  <Circle state={circleState(chosen, isCorrect, locked)} />
                </button>
              );
            })}
          </div>
        );
      }

      return (
        <ul className="space-y-1">
          {(question.options ?? []).map((option, i) => {
            const chosen = multi ? selected.includes(i) : selected[0] === i;
            const isCorrect = multi
              ? (reveal?.correctAnswers?.includes(i) ?? false)
              : reveal?.correctAnswer === i;
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={locked}
                  aria-pressed={chosen}
                  onClick={() => {
                    if (multi) {
                      const next = chosen
                        ? selected.filter((v) => v !== i)
                        : [...selected, i].sort((a, b) => a - b);
                      onChange(next.join(","));
                    } else {
                      onChange(String(i));
                    }
                  }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg py-1.5 text-left text-[15px] leading-relaxed disabled:cursor-default"
                >
                  <Circle state={circleState(chosen, isCorrect, locked)} />
                  <span className="whitespace-pre-line">
                    <Rich text={option} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      );
    }

    // ── Допуни ────────────────────────────────────────────────────────────
    case "fill": {
      const parts = answer.split("|");
      const setPart = (i: number, value: string) => {
        const next = [...parts];
        while (next.length < (question.fields?.length ?? 0)) next.push("");
        next[i] = value;
        onChange(next.join("|"));
      };

      // Кућице у табели, као у књизи (митоза и мејоза у задатку 97). На уском
      // екрану сваки ред табеле је картица са пољем за сваку колону.
      const table = question.table;
      if (table) {
        const at = (r: number, c: number) => r * table.columns.length + c;
        return (
          <>
            <table className="hidden w-full border-collapse text-[15px] sm:table">
              <thead>
                <tr className="text-sm">
                  <th className="border border-border px-3 py-2 text-left font-medium" />
                  {table.columns.map((column, c) => (
                    <th key={c} className="w-28 border border-border px-3 py-2 font-medium">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, r) => (
                  <tr key={r}>
                    <td className="border border-border px-3 py-2 leading-relaxed">{row}</td>
                    {table.columns.map((column, c) => (
                      <td key={c} className="border border-border px-2 py-1">
                        <input
                          type="text"
                          disabled={locked}
                          value={parts[at(r, c)] ?? ""}
                          onChange={(e) => setPart(at(r, c), e.target.value)}
                          aria-label={`${row} — ${column}`}
                          className={`${INPUT} text-center`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-3 sm:hidden">
              {table.rows.map((row, r) => (
                <div key={r} className="rounded-lg border border-border px-3 py-2.5">
                  <p className="text-[15px] leading-relaxed">{row}</p>
                  <div className="mt-1 grid grid-cols-2 gap-3">
                    {table.columns.map((column, c) => (
                      <label key={c} className="block">
                        <span className="text-xs font-medium text-muted-foreground">{column}</span>
                        <input
                          type="text"
                          disabled={locked}
                          value={parts[at(r, c)] ?? ""}
                          onChange={(e) => setPart(at(r, c), e.target.value)}
                          className={`${INPUT} text-center`}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        );
      }

      return (
        <div className="space-y-4">
          {(question.fields ?? []).map((field, i) => (
            <label key={i} className="block">
              <span className="text-[15px] leading-relaxed">{field.label}:</span>
              <input
                type="text"
                disabled={locked}
                value={parts[i] ?? ""}
                onChange={(e) => setPart(i, e.target.value)}
                className={INPUT}
              />
            </label>
          ))}
        </div>
      );
    }

    // ── Повежи: у сваком реду тачно један кружић ──────────────────────────
    case "match": {
      const right = question.rightItems ?? [];
      const left = question.leftItems ?? [];

      // Преко шест колона ни збирка више не црта табелу, већ листу — овде је
      // то падајући избор уз сваку ставку.
      if (right.length > 6) {
        return (
          <div className="space-y-3">
            {left.map((item, i) => (
              <div key={i} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <span className="flex-1 whitespace-pre-line text-[15px] leading-relaxed">
                  <Rich text={item} />
                </span>
                <select
                  disabled={locked}
                  value={
                    selected[i] === undefined || Number.isNaN(selected[i])
                      ? ""
                      : String(selected[i])
                  }
                  onChange={(e) => {
                    const next = [...selected];
                    while (next.length < left.length) next.push(-1);
                    next[i] = Number(e.target.value);
                    onChange(next.join(","));
                  }}
                  className={`min-h-11 w-full rounded-lg border bg-background px-2 text-[17px] outline-none sm:w-72 ${
                    locked && reveal?.correctPairs
                      ? reveal.correctPairs[i] === selected[i]
                        ? "border-emerald-500"
                        : "border-rose-500"
                      : "border-border focus:border-foreground"
                  }`}
                >
                  <option value="">— изабери —</option>
                  {right.map((option, j) => (
                    <option key={j} value={j}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            {question.extraRight ? (
              <p className="text-sm text-muted-foreground">
                Једна ставка из десне колоне је вишак.
              </p>
            ) : null}
          </div>
        );
      }

      return (
        <>
          <ChoiceTable
            rows={left}
            columns={right}
            locked={locked}
            isChosen={(r, c) => selected[r] === c}
            isExpected={(r, c) => reveal?.correctPairs?.[r] === c}
            onPick={(r, c) => {
              const next = [...selected];
              while (next.length < left.length) next.push(-1);
              next[r] = c;
              onChange(next.join(","));
            }}
          />
          {question.extraRight ? (
            <p className="mt-2 text-sm text-muted-foreground">Једна ставка је вишак.</p>
          ) : null}
        </>
      );
    }

    // ── Табела у којој се у реду боји више кружића, или ниједан ───────────
    case "grid": {
      const chosen = new Set(
        answer
          .split(",")
          .map((p) => p.trim())
          .filter((p) => p !== ""),
      );
      const expected = new Set(
        (reveal?.correctCells ?? []).flatMap((cols, row) => cols.map((col) => cellKey(row, col))),
      );

      return (
        <ChoiceTable
          rows={question.rows ?? []}
          columns={question.columns ?? []}
          locked={locked}
          isChosen={(r, c) => chosen.has(cellKey(r, c))}
          isExpected={(r, c) => expected.has(cellKey(r, c))}
          onPick={(r, c) => {
            const key = cellKey(r, c);
            const next = new Set(chosen);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            onChange([...next].sort(byCell).join(","));
          }}
        />
      );
    }

    // ── Поређај ───────────────────────────────────────────────────────────
    case "order": {
      const items = question.items ?? [];
      return (
        <div className="space-y-3">
          {items.map((item, i) => (
            <label key={i} className="flex items-center gap-3">
              <select
                disabled={locked}
                aria-label={`Место за: ${item}`}
                value={
                  selected[i] === undefined || Number.isNaN(selected[i])
                    ? ""
                    : String(selected[i])
                }
                onChange={(e) => {
                  const next = [...selected];
                  while (next.length < items.length) next.push(-1);
                  next[i] = Number(e.target.value);
                  onChange(next.join(","));
                }}
                className={`min-h-11 w-16 shrink-0 rounded-md border bg-background px-2 text-center text-[17px] outline-none ${
                  locked && reveal?.correctOrder
                    ? reveal.correctOrder[i] === selected[i]
                      ? "border-emerald-500"
                      : "border-rose-500"
                    : "border-muted-foreground/60 focus:border-foreground"
                }`}
              >
                <option value="">—</option>
                {items.map((_, j) => (
                  <option key={j} value={j + 1}>
                    {j + 1}
                  </option>
                ))}
              </select>
              <span className="flex-1 whitespace-pre-line text-[15px] leading-relaxed">
                {item}
              </span>
            </label>
          ))}
        </div>
      );
    }

    // ── Тачно / нетачно ───────────────────────────────────────────────────
    case "tf": {
      const values = answer.split(",").map((v) => v.trim().toUpperCase());
      const flags = ["T", "N"] as const;
      return (
        <ChoiceTable
          rows={question.statements ?? []}
          columns={[question.trueLabel ?? "Тачно", question.falseLabel ?? "Нетачно"]}
          corner="Тврдња"
          locked={locked}
          isChosen={(r, c) => values[r] === flags[c]}
          isExpected={(r, c) => {
            const expected = reveal?.correct?.[r];
            return expected !== undefined && (c === 0) === expected;
          }}
          onPick={(r, c) => {
            const next = [...values];
            while (next.length < (question.statements?.length ?? 0)) next.push("");
            next[r] = flags[c]!;
            onChange(next.join(","));
          }}
        />
      );
    }

    // ── Подвуци / обој кружиће испод речи ─────────────────────────────────
    case "pick": {
      const tokens = question.tokens ?? [];
      // Реченице и стихови иду један испод другог; речи и гласови теку у реду,
      // као у књизи. Само дужина најдужег жетона није довољан знак: десетерац
      // има двадесетак знакова, па би низ стихова текао као да су речи и ученик
      // не би видео где се стих завршава. Зато и просек.
      const avg = tokens.length
        ? tokens.reduce((sum, t) => sum + t.length, 0) / tokens.length
        : 0;
      const asLines = tokens.some((t) => t.length > 40) || avg > 15;

      return (
        <div>
          <p className="mb-3 text-sm text-muted-foreground">
            Обој кружић испод дела текста који означаваш.
          </p>
          <div className={asLines ? "space-y-1" : "flex flex-wrap items-end gap-x-1 gap-y-2"}>
            {tokens.map((token, i) => {
              const chosen = selected.includes(i);
              const isCorrect = reveal?.correctTokens?.includes(i) ?? false;
              const state = circleState(chosen, isCorrect, locked);
              return (
                <button
                  key={i}
                  type="button"
                  disabled={locked}
                  aria-pressed={chosen}
                  onClick={() => {
                    const next = chosen
                      ? selected.filter((v) => v !== i)
                      : [...selected, i].sort((a, b) => a - b);
                    onChange(next.join(","));
                  }}
                  className={`flex min-h-11 min-w-11 ${
                    asLines ? "w-full flex-row items-center gap-3" : "flex-col items-center gap-1 px-1"
                  } text-left disabled:cursor-default`}
                >
                  {asLines ? <Circle state={state} /> : null}
                  <span
                    className={`text-[15px] leading-relaxed ${
                      chosen ? "underline decoration-2 underline-offset-4" : ""
                    }`}
                  >
                    {token}
                  </span>
                  {asLines ? null : <Circle state={state} size={14} />}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    // ── Слободан одговор ──────────────────────────────────────────────────
    case "open":
      return (
        <textarea
          disabled={locked}
          value={answer}
          onChange={(e) => onChange(e.target.value)}
          rows={question.lines ?? 5}
          placeholder="Овде напиши свој одговор."
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-[17px] leading-relaxed outline-none focus:border-foreground disabled:opacity-70"
        />
      );

    default:
      return null;
  }
}

function Reveal({
  question,
  reveal,
  selfMark,
  onSelfMark,
}: {
  question: Question;
  reveal: Revealed;
  selfMark?: boolean | null;
  onSelfMark?: (correct: boolean) => void;
}) {
  return (
    <div className="mt-5 space-y-3 rounded-lg bg-muted/40 px-4 py-3 text-[15px] leading-relaxed">
      {/*
        Приказује се само први облик. Остали су ту да се призна и други
        редослед или синоним („4, 1“ уместо „1, 4“), а листа од десет облика
        истог одговора би се читала као десет различитих одговора.
      */}
      {question.type === "fill" && reveal.correctFields ? (
        <div>
          <p className="mb-1 text-sm font-medium text-muted-foreground">Тачан одговор</p>
          <ul className="list-inside list-disc">
            {reveal.correctFields.map((variants, i) => (
              <li key={i}>
                {question.fields?.[i]?.label ? `${question.fields[i]!.label}: ` : ""}
                {variants[0]}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {question.type === "open" ? (
        <div className="space-y-2">
          <div>
            <p className="mb-1 text-sm font-medium text-emerald-400">Прихватљив одговор</p>
            <p className="whitespace-pre-line">{reveal.acceptable}</p>
          </div>
          {reveal.unacceptable ? (
            <div>
              <p className="mb-1 text-sm font-medium text-rose-400">Неприхватљив одговор</p>
              <p className="whitespace-pre-line">{reveal.unacceptable}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      <div>
        <p className="mb-1 text-sm font-medium text-muted-foreground">Објашњење</p>
        <p className="whitespace-pre-line">{reveal.explanation}</p>
      </div>

      {reveal.standard ? (
        <p className="text-sm text-muted-foreground">Образовни стандард: {reveal.standard}</p>
      ) : null}

      {/*
        Задатке писања сервер не бодује — не постоји начин да машина процени да
        ли је образложење прихватљиво. Уместо да остану без поена, ученик их сам
        оцењује поредећи свој одговор са моделом изнад.
      */}
      {!question.scored && onSelfMark ? (
        <div className="border-t border-border/60 pt-3">
          <p className="mb-2 text-sm text-muted-foreground">
            Упореди свој одговор са моделом и сам процени:
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onSelfMark(true)}
              className="flex min-h-11 items-center gap-2 whitespace-nowrap px-2 text-sm"
            >
              <Circle state={selfMark === true ? "correct" : "empty"} />
              Одговорио сам тачно
            </button>
            <button
              type="button"
              onClick={() => onSelfMark(false)}
              className="flex min-h-11 items-center gap-2 whitespace-nowrap px-2 text-sm"
            >
              <Circle state={selfMark === false ? "wrong" : "empty"} />
              Нисам
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
