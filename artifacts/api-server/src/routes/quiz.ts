import { Router, type IRouter } from "express";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, quizAttempts, users } from "@workspace/db";
import { questions, questionById } from "../data/questions";
import { AREAS, LEVELS, isScored, type Area, type Level } from "../data/types";
import { revealQuestion, sanitizeQuestion, scoreAnswer } from "../lib/scoring";
import { recordItems, sanitizeClientInfo } from "../lib/attempt-items";
import { canPractice, getSettings, phaseForAttempt } from "../lib/study";
import { requireAuth, type AuthedRequest } from "../middlewares/auth";

const router: IRouter = Router();

const percent = (score: number, total: number) =>
  Math.round((score / Math.max(total, 1)) * 100);

const isLevel = (value: unknown): value is Level =>
  LEVELS.some((l) => l.key === value);

const isArea = (value: unknown): value is Area =>
  AREAS.some((a) => a.key === value);

const practiceQuestions = (level: Level, area: Area) =>
  questions.filter((q) => q.level === level && q.area === area);

async function practiceAttempts(userId: number) {
  return db
    .select()
    .from(quizAttempts)
    .where(and(eq(quizAttempts.userId, userId), isNull(quizAttempts.examKey)))
    .orderBy(desc(quizAttempts.createdAt));
}

// ── Структура збирке ──────────────────────────────────────────────────────
// Клијент не зна унапред које области имају задатака: збирка се допуњује, па
// би уграђена листа у фронтенду брзо престала да одговара стварности.
router.get("/catalog", requireAuth, async (req, res) => {
  const user = (req as AuthedRequest).user;
  const attempts = await practiceAttempts(user.id);
  const settings = await getSettings();

  // Каталог се приказује и кад вежбање није допуштено, али са разлогом —
  // ученик треба да зна зашто, а не да наиђе на празан екран.
  const practice = canPractice(user, settings);

  const best = (level: Level, area: Area) => {
    const matching = attempts.filter((a) => a.level === level && a.area === area);
    if (matching.length === 0) return null;
    return matching.reduce((max, a) => Math.max(max, a.percentage), 0);
  };

  res.json({
    practiceAllowed: practice.ok,
    practiceReason: practice.ok ? null : practice.reason,
    levels: LEVELS.map((level) => ({
      key: level.key,
      label: level.label,
      areas: AREAS.map((area) => {
        const list = practiceQuestions(level.key, area.key);
        return {
          key: area.key,
          label: area.label,
          questionCount: list.length,
          // Бројеви задатака из књиге, да ученик на картици области види које
          // задатке из збирке ту решава (нпр. 48–51).
          questionIds: list.map((q) => q.id),
          scoredCount: list.filter(isScored).length,
          // Најбољи резултат се чита из покушаја баш те области, а не из
          // „најбољег укупног“ покушаја: области се вежбају одвојено, па
          // најбољи укупни покушај по правилу и не садржи тражену област.
          bestScore: best(level.key, area.key),
          attemptsCount: attempts.filter(
            (a) => a.level === level.key && a.area === area.key,
          ).length,
        };
      }),
    })),
  });
});

// ── Задаци за вежбање ─────────────────────────────────────────────────────
router.get("/questions", requireAuth, async (req, res) => {
  const user = (req as AuthedRequest).user;
  const settings = await getSettings();

  // Иста провера као при предаји: без ње би контролна грана могла да вежба
  // тако што сама позове ову путању.
  const allowedToPractice = canPractice(user, settings);
  if (!allowedToPractice.ok) {
    res.status(403).json({ message: allowedToPractice.reason });
    return;
  }

  const { level, area } = req.query as Record<string, string | undefined>;

  if (!isLevel(level) || !isArea(area)) {
    res.status(400).json({ message: "Потребно је изабрати ниво и област." });
    return;
  }

  res.json(practiceQuestions(level, area).map(sanitizeQuestion));
});

// ── Провера једног одговора ───────────────────────────────────────────────
// Вежбање иде задатак по задатак: ученик одговори, одмах види да ли је тачно и
// зашто, па прелази на следећи. Ова рута зато не уписује покушај — покушај се
// уписује тек кад се област заврши, преко `/attempts`. Да свака провера пише у
// базу, једно вежбање од тридесет задатака било би тридесет покушаја и просек
// на прегледу не би значио ништа.
//
// Провера гране мора да стоји и овде, не само на `/questions` и `/attempts`.
// Ова рута враћа `revealQuestion` — тачан одговор и објашњење. Без провере би
// контролна грана прошла кроз све бројеве задатака и прочитала цело решење, па
// би добила исти третман као експериментална и поређење би нестало.
router.post("/check", requireAuth, async (req, res) => {
  const user = (req as AuthedRequest).user;
  const allowedToPractice = canPractice(user, await getSettings());
  if (!allowedToPractice.ok) {
    res.status(403).json({ message: allowedToPractice.reason });
    return;
  }

  const body = req.body as { questionId?: number; answer?: string };
  const question = questionById(Number(body.questionId));

  if (!question) {
    res.status(404).json({ message: "Задатак није пронађен." });
    return;
  }

  const answer = typeof body.answer === "string" ? body.answer : "";

  res.json({
    id: question.id,
    scored: isScored(question),
    // Задаци писаног изражавања немају тачан одговор који се може проверити,
    // па се враћа null — ученик сам процењује уз приказани модел одговора.
    correct: isScored(question) ? scoreAnswer(question, answer) : null,
    reveal: revealQuestion(question),
  });
});

// ── Предаја одговора ──────────────────────────────────────────────────────
router.post("/attempts", requireAuth, async (req, res) => {
  try {
    const user = (req as AuthedRequest).user;
    const settings = await getSettings();

    // Скривање дугмета није заштита: контролна грана овде добија 403, ма како
    // до путање дошла.
    const allowedToPractice = canPractice(user, settings);
    if (!allowedToPractice.ok) {
      res.status(403).json({ message: allowedToPractice.reason });
      return;
    }

    const body = req.body as {
      level?: string;
      area?: string;
      answers?: { questionId: number; answer: string; timeSpentMs?: number }[];
      startedAt?: string;
      durationMs?: number;
      clientInfo?: unknown;
    };

    const given = Array.isArray(body.answers) ? body.answers : [];
    if (given.length === 0) {
      res.status(400).json({ message: "Нема предатих одговора." });
      return;
    }

    // Скуп задатака се одређује из захтева само толико што се проверава коме
    // ниво и област стварно припадају — саме вредности се читају из збирке.
    // Да се узимају из тела, ученик би свој резултат уписао у било коју област.
    const first = questionById(given[0]!.questionId);
    if (!first) {
      res.status(400).json({ message: "Непознат задатак." });
      return;
    }

    const relevant = practiceQuestions(first.level, first.area);

    const allowed = new Set(relevant.map((q) => q.id));
    if (given.some((a) => !allowed.has(a.questionId))) {
      res.status(400).json({ message: "Одговори не припадају истом скупу задатака." });
      return;
    }

    const answerMap = new Map(given.map((a) => [a.questionId, a.answer]));

    const scored = relevant.filter(isScored);
    const score = scored.reduce(
      (acc, q) => acc + (scoreAnswer(q, answerMap.get(q.id) ?? "") ? 1 : 0),
      0,
    );
    const total = scored.length;
    const percentage = percent(score, total);

    const [attempt] = await db
      .insert(quizAttempts)
      .values({
        userId: user.id,
        examKey: null,
        level: first.level,
        area: first.area,
        score,
        total,
        percentage,
        passed: percentage >= 50,
        answers: given,
        // Фазу уписује сервер из подешавања студије, никад клијент: иначе би
        // ученик свој рад прогласио којом хоће фазом.
        phase: phaseForAttempt(settings, "practice"),
        startedAt: body.startedAt ? new Date(body.startedAt) : null,
        durationMs: typeof body.durationMs === "number" ? Math.round(body.durationMs) : null,
        clientInfo: sanitizeClientInfo(body.clientInfo),
      })
      .returning();

    // Резултат по задатку — оно из чега се после чита шта је заборављено.
    // Уписује се и за незбодоване задатке (`open`), да се зна да су виђени.
    await recordItems(
      attempt!.id,
      user.id,
      relevant.map((q, i) => {
        const answer = answerMap.get(q.id) ?? "";
        return {
          questionId: q.id,
          questionType: q.type,
          level: q.level,
          area: q.area,
          answerRaw: answer,
          isCorrect: isScored(q) ? scoreAnswer(q, answer) : false,
          timeSpentMs: given.find((a) => a.questionId === q.id)?.timeSpentMs ?? null,
          position: i + 1,
        };
      }),
    );

    // Тек сада, пошто је одговор уписан, клијент сме да добије тачне одговоре.
    res.json({
      id: attempt!.id,
      score,
      total,
      percentage,
      passed: attempt!.passed,
      createdAt: attempt!.createdAt.toISOString(),
      reveal: relevant.map(revealQuestion),
      results: scored.map((q) => ({
        id: q.id,
        correct: scoreAnswer(q, answerMap.get(q.id) ?? ""),
      })),
    });
  } catch (err) {
    req.log.error({ err }, "Greška pri upisu pokušaja");
    res.status(500).json({ message: "Грешка при чувању резултата." });
  }
});

// ── Преглед напретка ──────────────────────────────────────────────────────
router.get("/dashboard", requireAuth, async (req, res) => {
  const user = (req as AuthedRequest).user;
  const attempts = await practiceAttempts(user.id);

  const solved = new Set<number>();
  for (const attempt of attempts) {
    for (const a of attempt.answers as { questionId: number }[]) {
      solved.add(a.questionId);
    }
  }

  res.json({
    attemptsCount: attempts.length,
    bestScore: attempts.reduce((max, a) => Math.max(max, a.percentage), 0),
    lastScore: attempts[0]?.percentage ?? null,
    solvedCount: solved.size,
    // Урађени задаци се броје кроз све покушаје вежбања, па именилац мора да
    // буде исти скуп — сви задаци збирке. У апликацији за српски је именилац
    // једном био само први део, и ученик је могао да „уради“ више од укупног.
    questionCount: questions.length,
    levelScores: LEVELS.map((level) => {
      const matching = attempts.filter((a) => a.level === level.key);
      return {
        key: level.key,
        label: level.label,
        attemptsCount: matching.length,
        bestScore:
          matching.length > 0
            ? matching.reduce((max, a) => Math.max(max, a.percentage), 0)
            : null,
      };
    }),
  });
});

router.get("/scoreboard", requireAuth, async (req, res) => {
  const user = (req as AuthedRequest).user;
  const { level, area } = req.query as Record<string, string | undefined>;

  const matches = (a: { level: string | null; area: string | null }) =>
    (!level || a.level === level) && (!area || a.area === area);

  const rowFor = (
    u: { username: string; fullName: string },
    list: { percentage: number; level: string | null; area: string | null }[],
  ) => {
    const filtered = list.filter(matches);
    return {
      username: u.username,
      fullName: u.fullName,
      bestScore:
        filtered.length > 0
          ? filtered.reduce((max, a) => Math.max(max, a.percentage), 0)
          : 0,
      attemptsCount: filtered.length,
      lastScore: filtered[0]?.percentage ?? null,
    };
  };

  if (user.role === "student") {
    const attempts = await practiceAttempts(user.id);
    res.json([{ rank: 1, ...rowFor(user, attempts) }]);
    return;
  }

  const allUsers = await db
    .select()
    .from(users)
    .where(and(eq(users.active, true), eq(users.role, "student")));
  const allAttempts = await db
    .select()
    .from(quizAttempts)
    .where(isNull(quizAttempts.examKey))
    .orderBy(desc(quizAttempts.createdAt));

  const rows = allUsers
    .map((u) => rowFor(u, allAttempts.filter((a) => a.userId === u.id)))
    .sort((a, b) => b.bestScore - a.bestScore || a.fullName.localeCompare(b.fullName, "sr"))
    .map((entry, index) => ({ rank: index + 1, ...entry }));

  res.json(rows);
});

export default router;
