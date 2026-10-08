import { useEffect, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { QuestionView } from "@/components/QuestionView";
import {
  api,
  AREA_LABELS,
  clientInfo,
  LEVEL_LABELS,
  type AnswerMap,
  type Area,
  type AttemptResult,
  type CheckResult,
  type Level,
  type Question,
} from "@/lib/api";

/**
 * Вежбање: задатак по задатак, са провером одмах после одговора.
 *
 * Раније је цела област стајала као један радни лист са предајом на крају. То
 * је личило на тест: ученик би тек после тридесет задатака сазнао шта је
 * погрешио, а дотад би исту грешку поновио више пута. Овде свака провера одмах
 * показује тачан одговор и објашњење.
 *
 * Покушај се уписује тек на крају области, из скупљених одговора — једно
 * вежбање је један покушај, па преглед напретка остаје упоредив.
 */
export default function PracticePage() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const params = new URLSearchParams(search);
  const level = params.get("level") as Level | null;
  const area = params.get("area") as Area | null;

  const [questions, setQuestions] = useState<Question[]>([]);

  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [checks, setChecks] = useState<Record<number, CheckResult>>({});
  const [selfMarks, setSelfMarks] = useState<Record<number, boolean>>({});

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Време по задатку: дуго задржавање уз тачан одговор значи несигурно знање,
  // и такве ставке прве „падну“ на каснијем мерењу. Мери се задржавање на
  // екрану, не тачно време размишљања — груба, али једина доступна мера.
  const sessionStart = useRef(new Date().toISOString());
  const enteredAt = useRef(Date.now());
  const timePerQuestion = useRef<Record<number, number>>({});

  useEffect(() => {
    const shown = questions[current]?.id;
    enteredAt.current = Date.now();
    return () => {
      if (shown === undefined) return;
      const spent = Date.now() - enteredAt.current;
      timePerQuestion.current[shown] = (timePerQuestion.current[shown] ?? 0) + spent;
    };
  }, [current, questions]);

  // Сваки задатак почиње од врха стране — иначе дугачак задатак остави ученика
  // на дну следећег. `scrollIntoView` би садржај подвукао под заглавље, па
  // `window.scrollTo`.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [current]);

  const [finished, setFinished] = useState<AttemptResult | null>(null);

  useEffect(() => {
    setLoading(true);
    setError("");
    setCurrent(0);
    setAnswers({});
    setChecks({});
    setSelfMarks({});
    setFinished(null);

    api<Question[]>(`/questions?level=${level}&area=${area}`)
      .then(setQuestions)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [level, area]);

  const question = questions[current];
  const check = question ? checks[question.id] : undefined;
  const answered = Object.keys(checks).length;

  const isCorrect = (q: Question) => {
    const c = checks[q.id];
    if (!c) return false;
    return c.scored ? c.correct === true : selfMarks[q.id] === true;
  };

  const correctCount = questions.filter(isCorrect).length;

  async function checkCurrent() {
    if (!question) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<CheckResult>("/check", {
        method: "POST",
        body: JSON.stringify({
          questionId: question.id,
          answer: answers[question.id] ?? "",
        }),
      });
      setChecks((prev) => ({ ...prev, [question.id]: result }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  /** Покушај се уписује једном, кад се вежбање заврши. */
  async function finish() {
    setBusy(true);
    setError("");
    try {
      // Задржавање на задатку који је тренутно на екрану још није уписано у
      // ref (то ради чишћење ефекта), па се додаје овде.
      const shown = questions[current]?.id;
      if (shown !== undefined) {
        timePerQuestion.current[shown] =
          (timePerQuestion.current[shown] ?? 0) + (Date.now() - enteredAt.current);
      }

      const payload = questions
        .filter((q) => checks[q.id])
        .map((q) => ({
          questionId: q.id,
          answer: answers[q.id] ?? "",
          timeSpentMs: timePerQuestion.current[q.id] ?? null,
        }));

      if (payload.length === 0) {
        navigate("/vezbanje");
        return;
      }

      const attempt = await api<AttemptResult>("/attempts", {
        method: "POST",
        body: JSON.stringify({
          answers: payload,
          // Збир вежбања између мерења је доза интервенције; без ње се може
          // рећи само да је резултат опао, што би се десило и без апликације.
          startedAt: sessionStart.current,
          durationMs: Date.now() - new Date(sessionStart.current).getTime(),
          clientInfo: clientInfo(),
        }),
      });
      setFinished(attempt);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="py-16 text-center text-muted-foreground">Учитавање…</p>;
  }

  const title = area ? AREA_LABELS[area] : "Вежбање";
  const subtitle = level ? LEVEL_LABELS[level] : "";

  if (questions.length === 0) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <BackLink onClick={() => navigate("/vezbanje")} />
        <p className="rounded-xl border border-border bg-card px-5 py-10 text-center text-muted-foreground">
          У овој области још нема унетих задатака.
        </p>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <BackLink onClick={() => navigate("/vezbanje")} />
        <div className="rounded-xl border border-primary/50 bg-primary/10 p-6 text-center">
          <p className="text-3xl font-semibold">{finished.percentage}%</p>
          <p className="mt-2 text-muted-foreground">
            Тачно {finished.score} од {finished.total} бодованих задатака
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Покушај је забележен.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setChecks({});
                setAnswers({});
                setSelfMarks({});
                setCurrent(0);
                setFinished(null);
              }}
              className="min-h-11 whitespace-nowrap rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground"
            >
              Вежбај поново
            </button>
            <button
              type="button"
              onClick={() => navigate("/vezbanje")}
              className="min-h-11 whitespace-nowrap rounded-lg border border-border px-5 text-sm"
            >
              Друга област
            </button>
          </div>
        </div>
      </div>
    );
  }

  const last = current === questions.length - 1;

  // Главна радња зависи од тога где је ученик: пре провере се проверава, после
  // провере се иде даље, а на последњем задатку се вежбање завршава.
  const main = !check
    ? {
        label: busy ? "Проверавам…" : "Провери одговор",
        onClick: checkCurrent,
        disabled: busy || (answers[question!.id] ?? "").trim() === "",
      }
    : last
      ? { label: busy ? "Чувам…" : "Заврши вежбање", onClick: finish, disabled: busy }
      : { label: "Следећи задатак", onClick: () => setCurrent((i) => i + 1), disabled: false };

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-44">
      <header>
        <BackLink onClick={() => navigate("/vezbanje")} />
        <h1 className="text-xl font-semibold">{title}</h1>
        {subtitle ? <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p> : null}
      </header>

      {error ? (
        <p className="rounded-lg border border-rose-500/50 bg-rose-500/10 px-4 py-3 text-sm">
          {error}
        </p>
      ) : null}

      {question ? (
        <QuestionView
          key={question.id}
          index={question.id}
          question={question}
          answer={answers[question.id] ?? ""}
          onChange={(value) =>
            setAnswers((prev) => ({ ...prev, [question.id]: value }))
          }
          reveal={check?.reveal}
          correct={check?.correct ?? undefined}
          selfMark={selfMarks[question.id] ?? null}
          onSelfMark={(value) =>
            setSelfMarks((prev) => ({ ...prev, [question.id]: value }))
          }
        />
      ) : null}

      <BottomBar
        questions={questions}
        current={current}
        checks={checks}
        isCorrect={isCorrect}
        correctCount={correctCount}
        answered={answered}
        onJump={setCurrent}
        onFinish={finish}
        busy={busy}
        main={main}
        canPrev={current > 0}
        canSkip={!last}
        onPrev={() => setCurrent((i) => i - 1)}
        onSkip={() => setCurrent((i) => i + 1)}
      />
    </div>
  );
}

function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-1 inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground"
    >
      ← Назад на области
    </button>
  );
}

/**
 * Трака при дну: где је ученик, колико је тачно и навигација. Стоји фиксирано,
 * да дугме за проверу буде на истом месту код сваког задатка, ма колико задатак
 * био дугачак.
 *
 * Скок на задатак иде преко падајућег избора, а не преко квадратића: квадратић
 * који стане у ред на 320px нема 44px за прст. На ширем екрану квадратићи
 * остају, али само као преглед.
 */
function BottomBar({
  questions,
  current,
  checks,
  isCorrect,
  correctCount,
  answered,
  onJump,
  onFinish,
  busy,
  main,
  canPrev,
  canSkip,
  onPrev,
  onSkip,
}: {
  questions: Question[];
  current: number;
  checks: Record<number, unknown>;
  isCorrect: (q: Question) => boolean;
  correctCount: number;
  answered: number;
  onJump: (index: number) => void;
  onFinish: () => void;
  busy: boolean;
  main: { label: string; onClick: () => void; disabled: boolean };
  canPrev: boolean;
  canSkip: boolean;
  onPrev: () => void;
  onSkip: () => void;
}) {
  const percent = Math.round((answered / questions.length) * 100);
  const mark = (q: Question) => (checks[q.id] === undefined ? "" : isCorrect(q) ? " ✓" : " ✗");

  return (
    <div className="fixed inset-x-0 bottom-0 border-t border-border bg-background/95 backdrop-blur">
      <div className="mx-auto max-w-3xl px-4 pb-3 pt-1">
        <div className="flex items-center gap-3 text-sm">
          <select
            value={current}
            onChange={(e) => onJump(Number(e.target.value))}
            aria-label="Иди на задатак"
            className="min-h-11 rounded-lg border border-border bg-background px-2 text-[17px] outline-none focus:border-foreground"
          >
            {questions.map((q, i) => (
              <option key={q.id} value={i}>
                {`${i + 1} / ${questions.length}${mark(q)}`}
              </option>
            ))}
          </select>
          <span className="whitespace-nowrap text-muted-foreground">
            тачно {correctCount} / {answered}
          </span>
          {answered > 0 ? (
            <button
              type="button"
              onClick={onFinish}
              disabled={busy}
              aria-label="Сачувај покушај и заврши вежбање"
              className="ml-auto inline-flex min-h-11 items-center whitespace-nowrap px-2 text-sm text-muted-foreground hover:text-foreground disabled:opacity-50"
            >
              {/* Кратак натпис: са „Сачувај и изађи“ ред је на 320px шири од екрана. */}
              Сачувај
            </button>
          ) : null}
        </div>

        <div className="mb-2 mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>

        <div aria-hidden className="mb-2 hidden flex-wrap gap-1 sm:flex">
          {questions.map((q, i) => {
            const done = checks[q.id] !== undefined;
            const ok = done && isCorrect(q);
            return (
              <span
                key={q.id}
                className={`h-2.5 w-5 rounded-sm ${
                  i === current ? "ring-2 ring-primary ring-offset-1 ring-offset-background" : ""
                } ${!done ? "bg-muted-foreground/30" : ok ? "bg-emerald-500" : "bg-rose-500"}`}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canPrev}
            onClick={onPrev}
            aria-label="Претходни задатак"
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-border px-3 text-sm disabled:opacity-40"
          >
            ←<span className="hidden sm:inline">Претходни</span>
          </button>
          <button
            type="button"
            onClick={main.onClick}
            disabled={main.disabled}
            className="inline-flex min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            {main.label}
          </button>
          <button
            type="button"
            disabled={!canSkip}
            onClick={onSkip}
            aria-label="Прескочи задатак"
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-border px-3 text-sm disabled:opacity-40"
          >
            <span className="hidden sm:inline">Прескочи</span>→
          </button>
        </div>
      </div>
    </div>
  );
}
