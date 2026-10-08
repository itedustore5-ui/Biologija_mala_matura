import { useEffect, useState } from "react";
import {
  api,
  AREA_SHORT,
  LEVEL_LABELS,
  type Area,
  type Level,
  type ScoreboardEntry,
} from "@/lib/api";

const LEVELS = Object.keys(LEVEL_LABELS) as Level[];
// Листа се чита из натписа, а не пише руком: у апликацији за српски је овде
// стајала своја листа области, па би при преносу на други предмет филтер
// показивао области којих у збирци нема.
const AREAS = Object.keys(AREA_SHORT) as Area[];

export default function ScoreboardPage() {
  const [level, setLevel] = useState<Level | "">("");
  const [area, setArea] = useState<Area | "">("");
  const [rows, setRows] = useState<ScoreboardEntry[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (level) params.set("level", level);
    if (area) params.set("area", area);
    const query = params.toString();

    api<ScoreboardEntry[]>(`/scoreboard${query ? `?${query}` : ""}`)
      .then(setRows)
      .catch((err: Error) => setError(err.message));
  }, [level, area]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Ранг-листа</h1>
        <p className="mt-1 text-muted-foreground">
          Приказује се само вежбање. Тестови са завршних испита имају другачије
          бодовање, па се не мешају у исти просек.
        </p>
      </header>

      <div className="flex flex-wrap gap-3">
        <select
          value={level}
          onChange={(e) => setLevel(e.target.value as Level | "")}
          className="min-h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary"
        >
          <option value="">Сви нивои</option>
          {LEVELS.map((key) => (
            <option key={key} value={key}>
              {LEVEL_LABELS[key]}
            </option>
          ))}
        </select>
        <select
          value={area}
          onChange={(e) => setArea(e.target.value as Area | "")}
          className="min-h-11 rounded-lg border border-border bg-background px-3 outline-none focus:border-primary"
        >
          <option value="">Све области</option>
          {AREAS.map((key) => (
            <option key={key} value={key}>
              {AREA_SHORT[key]}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <p className="rounded-lg border border-rose-500/50 bg-rose-500/10 px-4 py-3">{error}</p>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left font-medium">#</th>
              <th className="px-4 py-3 text-left font-medium">Ученик</th>
              <th className="px-4 py-3 text-right font-medium">Најбоље</th>
              <th className="hidden px-4 py-3 text-right font-medium sm:table-cell">Покушаја</th>
              <th className="hidden px-4 py-3 text-right font-medium sm:table-cell">Последње</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.username} className="border-t border-border">
                <td className="px-4 py-3">{row.rank}</td>
                <td className="px-4 py-3">{row.fullName}</td>
                <td className="px-4 py-3 text-right font-semibold">{row.bestScore}%</td>
                <td className="hidden px-4 py-3 text-right sm:table-cell">{row.attemptsCount}</td>
                <td className="hidden px-4 py-3 text-right sm:table-cell">
                  {row.lastScore === null ? "—" : `${row.lastScore}%`}
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                  Нема резултата за изабрани филтер.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
