import { useEffect, useMemo, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { QuestionView } from "@/components/QuestionView";
import {
  api,
  formatPoints,
  type AnswerMap,
  type ExamAttemptResult,
  type ExamDetail,
  type ExamSummary,
} from "@/lib/api";

/** Листа тестова са претходних завршних испита. */
export function ExamsPage() {
  const [, navigate] = useLocation();
  const [exams, setExams] = useState<ExamSummary[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<ExamSummary[]>("/exams")
      .then(setExams)
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) {
    return <p className="rounded-lg border border-rose-500/50 bg-rose-500/10 px-4 py-3">{error}</p>;
  }
  if (!exams) {
    return <p className="py-16 text-center text-muted-foreground">Учитавање…</p>;
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Тестови из претходних година</h1>
        <p className="mt-1 text-muted-foreground">
          Званични тестови из биологије са завршних испита раде се у целини и
          бодују по званичном кључу: сваки задатак носи највише 1 бод, а пола
          бода само тамо где кључ то предвиђа.
        </p>
      </header>

      {exams.length === 0 ? (
        <div className="rounded-xl border border-border bg-card px-5 py-10 text-center">
          <p className="text-muted-foreground">Још нема унетих тестова.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Тестови се уносе скриптом{" "}
            <code className="rounded bg-muted px-1.5 py-0.5">scripts/import-exam.mjs</code>. Овде се
            намерно не приказују измишљени тестови: ученику би деловали као
            званични, а не би то били.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {exams.map((exam) => (
            <button
              key={exam.key}
              type="button"
              onClick={() => navigate(`/testovi/test?key=${encodeURIComponent(exam.key)}`)}
              className="rounded-xl border border-border bg-card p-4 text-left transition hover:border-primary/60"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{exam.label}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {exam.year}
                    {exam.term ? ` · ${exam.term} рок` : ""}
                  </p>
                </div>
                {exam.bestPoints !== null ? (
                  <span className="shrink-0 rounded-md bg-primary/15 px-2 py-1 text-sm font-semibold text-primary">
                    {formatPoints(exam.bestPoints)}/{exam.totalPoints}
                  </span>
                ) : null}
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {exam.questionCount} задатака · {exam.totalPoints} поена
                {exam.durationMinutes ? ` · ${exam.durationMinutes} минута` : ""}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Решавање једног теста. */
export function ExamPage() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const key = new URLSearchParams(search).get("key");

  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [result, setResult] = useState<ExamAttemptResult | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!key) return;
    api<ExamDetail>(`/exams/${encodeURIComponent(key)}`)
      .then(setExam)
      .catch((err: Error) => setError(err.message));
  }, [key]);

  const reveal = useMemo(
    () => (result ? new Map(result.reveal.map((r) => [r.id, r])) : null),
    [result],
  );
  const points = useMemo(
    () => (result ? new Map(result.results.map((r) => [r.id, r.points])) : null),
    [result],
  );

  async function submit() {
    if (!exam) return;
    setSending(true);
    setError("");
    try {
      const payload = exam.questions
        .filter((q) => (answers[q.id] ?? "").trim() !== "")
        .map((q) => ({ questionId: q.id, answer: answers[q.id]! }));
      const attempt = await api<ExamAttemptResult>(
        `/exams/${encodeURIComponent(exam.key)}/attempts`,
        { method: "POST", body: JSON.stringify({ answers: payload }) },
      );
      setResult(attempt);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  if (error) {
    return <p className="rounded-lg border border-rose-500/50 bg-rose-500/10 px-4 py-3">{error}</p>;
  }
  if (!exam) {
    return <p className="py-16 text-center text-muted-foreground">Учитавање…</p>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-24">
      <header>
        <button
          type="button"
          onClick={() => navigate("/testovi")}
          className="mb-1 inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground"
        >
          ← Назад на тестове
        </button>
        <h1 className="text-2xl font-semibold">{exam.label}</h1>
        <p className="mt-1 text-muted-foreground">
          {exam.totalPoints} поена
          {exam.durationMinutes ? ` · ${exam.durationMinutes} минута` : ""}
        </p>
      </header>

      {result ? (
        <ResultSummary
          pointsEarned={result.pointsEarned}
          pointsTotal={result.pointsTotal}
          percentage={result.percentage}
          tasks={exam.questions.map((q, i) => ({
            number: i + 1,
            status: statusOf(points?.get(q.id) ?? 0, q.points, (answers[q.id] ?? "").trim() !== ""),
          }))}
        />
      ) : null}

      <div className="space-y-4">
        {exam.questions.map((q, i) => (
          <div key={q.id} id={`zadatak-${i + 1}`}>
            <QuestionView
              index={i + 1}
              question={q}
              answer={answers[q.id] ?? ""}
              onChange={(value) => setAnswers((prev) => ({ ...prev, [q.id]: value }))}
              reveal={reveal?.get(q.id)}
              correct={points ? points.get(q.id) === q.points : undefined}
              earnedPoints={points?.get(q.id)}
            />
          </div>
        ))}
      </div>

      {!result ? (
        <div className="fixed inset-x-0 bottom-0 border-t border-border bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center justify-end px-4 py-3">
            <button
              type="button"
              onClick={submit}
              disabled={sending}
              className="inline-flex min-h-11 items-center whitespace-nowrap rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground disabled:opacity-60"
            >
              {sending ? "Предајем…" : "Предај тест"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

type TaskStatus = "tacno" | "delimicno" | "netacno" | "prazno";

function statusOf(earned: number, max: number, answered: boolean): TaskStatus {
  if (earned >= max) return "tacno";
  if (earned > 0) return "delimicno";
  return answered ? "netacno" : "prazno";
}

const STATUS_STYLE: Record<TaskStatus, string> = {
  tacno: "border-emerald-500 bg-emerald-500/15 text-emerald-300",
  delimicno: "border-amber-400 bg-amber-400/15 text-amber-200",
  netacno: "border-rose-500 bg-rose-500/15 text-rose-300",
  prazno: "border-border bg-muted text-muted-foreground",
};

/**
 * Преглед после предаје: колико је задатака тачно, делимично, нетачно и без
 * одговора, и дугме за сваки задатак које води до њега — да ученик у тесту
 * од 20 задатака одмах нађе где је погрешио.
 */
function ResultSummary({
  pointsEarned,
  pointsTotal,
  percentage,
  tasks,
}: {
  pointsEarned: number;
  pointsTotal: number;
  percentage: number;
  tasks: { number: number; status: TaskStatus }[];
}) {
  const count = (status: TaskStatus) => tasks.filter((t) => t.status === status).length;
  const goTo = (number: number) => {
    const el = document.getElementById(`zadatak-${number}`);
    // scrollIntoView би подвукао задатак под лепљиво заглавље.
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 16 });
  };

  return (
    <div className="space-y-4 rounded-xl border border-primary/50 bg-primary/10 p-4 sm:p-5">
      <p className="text-lg font-semibold">
        {formatPoints(pointsEarned)} од {formatPoints(pointsTotal)} поена ({percentage}%)
      </p>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <li className="text-emerald-300">Тачно: {count("tacno")}</li>
        <li className="text-amber-200">Делимично: {count("delimicno")}</li>
        <li className="text-rose-300">Нетачно: {count("netacno")}</li>
        <li className="text-muted-foreground">Без одговора: {count("prazno")}</li>
      </ul>
      <div className="flex flex-wrap gap-2" aria-label="Задаци">
        {tasks.map((t) => (
          <button
            key={t.number}
            type="button"
            onClick={() => goTo(t.number)}
            aria-label={`Задатак ${t.number}`}
            className={`flex h-11 w-11 items-center justify-center rounded-lg border text-[15px] font-semibold tabular-nums ${STATUS_STYLE[t.status]}`}
          >
            {t.number}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        У задацима испод зелено је тачан одговор, а црвено твој погрешан одговор.
      </p>
    </div>
  );
}
