import type { Question } from "../types";
import { osnovniOsobine } from "./osnovni-osobine";
import { osnovniGradja } from "./osnovni-gradja";
import { osnovniNasledjivanje } from "./osnovni-nasledjivanje";
import { osnovniEkosistem } from "./osnovni-ekosistem";
import { osnovniZdravlje } from "./osnovni-zdravlje";
import { srednjiOsobine } from "./srednji-osobine";
import { srednjiGradja } from "./srednji-gradja";
import { srednjiNasledjivanje } from "./srednji-nasledjivanje";
import { srednjiEkosistem } from "./srednji-ekosistem";
import { srednjiZdravlje } from "./srednji-zdravlje";
import { napredniOsobine } from "./napredni-osobine";
import { napredniGradja } from "./napredni-gradja";
import { napredniNasledjivanje } from "./napredni-nasledjivanje";
import { napredniEkosistem } from "./napredni-ekosistem";
import { napredniZdravlje } from "./napredni-zdravlje";

// Редослед прати збирку: ниво по ниво, а у сваком нивоу пет области истим
// редом као у образовним стандардима.
export const questions: Question[] = [
  ...osnovniOsobine,
  ...osnovniGradja,
  ...osnovniNasledjivanje,
  ...osnovniEkosistem,
  ...osnovniZdravlje,
  ...srednjiOsobine,
  ...srednjiGradja,
  ...srednjiNasledjivanje,
  ...srednjiEkosistem,
  ...srednjiZdravlje,
  ...napredniOsobine,
  ...napredniGradja,
  ...napredniNasledjivanje,
  ...napredniEkosistem,
  ...napredniZdravlje,
];

const byId = new Map(questions.map((q) => [q.id, q]));

/**
 * Задатак се тражи по броју, никад по позицији у низу.
 * Позиција се мења при сваком допуњавању збирке, а број задатка је оно што је
 * уписано у већ сачуваним покушајима — тражење по позицији би им променило
 * значење уназад.
 */
export const questionById = (id: number): Question | undefined => byId.get(id);

export type { Question };
