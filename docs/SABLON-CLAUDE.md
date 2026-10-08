# CLAUDE.md — šablon za predmete male mature

Ovaj fajl se **kopira u koren novog repoa pod imenom `CLAUDE.md`**, pa se popune
mesta označena sa «…». Sve ostalo važi za svaki predmet.

Izvučeno iz izgrađene aplikacije za srpski jezik (441 zadatak, dva režima rada,
instrument istraživanja). Pravila i zamke ispod nisu teorija — svaka stavka je
nešto što je u tom projektu pošlo naopako i popravljeno.

Uz `CLAUDE.md` se u novi repo kopiraju i:

- `docs/ISTRAZIVANJE.md` — aplikacija kao instrument merenja
- `docs/PREPISIVANJE.md` — stanje prepisivanja zbirke
- `docs/DEPLOY.md` — Render + Postgres

---

## Šta je ovo

Aplikacija za pripremu **završnog ispita iz predmeta «БИОЛОГИЈА»** (mala matura).
Sadržaj je prepisan iz *«пун назив збирке»*, izdanje Zavoda za vrednovanje
kvaliteta obrazovanja i vaspitanja za školsku «2025/2026». godinu (skenirani PDF
stoji u korenu repoa; nije u gitu — vidi `.gitignore`).

**Struktura aplikacije prati strukturu zbirke.** Ne izmišlja se svoja podela.
Za srpski je bila:

```
Prvi deo   → osnovni / srednji / napredni nivo
               └ 4 oblasti: čitanje · pisano izražavanje · gramatika · književnost
Drugi deo  → odabrani tekstovi + zadaci uz njih
Testovi iz prethodnih godina → zaseban modul (exam_key ≠ NULL)
```

Za «БИОЛОГИЈА» je: «опиши стварну поделу из збирке — нивои? области? теме?».

Prioritet je tačnost podataka. Greška u prikazu je neprijatna; netačan tačan
odgovor uči učenika pogrešno pred ispit koji polaže jednom.

---

## Odakle dolaze tačni odgovori

**Isključivo iz odeljka РЕШЕЊА na kraju zbirke, nikad iz označenih kružića u
samom zadatku.**

Primerak iz kojeg se prepisuje po pravilu je nečiji **rešeni** primerak i na
više mesta je pogrešno označen. U zbirci za srpski, kod zadatka 3 lirska pesma
je bila označena kao naučni stil.

Kad rešenje nije jednoznačno (podvučene reči, obojeni kružići), strana se seče
na većoj rezoluciji i gleda uvećano. Jedna pogrešno pročitana crta obara ceo
zadatak.

Ako u samoj zbirci postoji greška, **odgovor se izvodi iz pravila i to se
zapisuje u komentar uz zadatak** — da sledeći čitalac ne „popravi“ nazad.
(U srpskom: pod rešenjem 23 stoji odgovor na zadatak 70.)

---

## Struktura

pnpm workspace monorepo. Imena paketa se menjaju po predmetu, raspored ne.

```
artifacts/api-server/     Express 5, Drizzle, HMAC-SHA256 tokeni
  src/data/types.ts         model zadatka i oblasti — jedno mesto istine
  src/data/questions/       zadaci, jedan fajl po nivou i oblasti
  src/data/texts.ts         odabrani tekstovi / prilozi drugog dela
  src/data/exams/           testovi sa prethodnih završnih ispita
  src/lib/scoring.ts        bodovanje vežbanja + sanitizacija
  src/lib/exam-scoring.ts   bodovanje ispita (delimični poeni)
  src/lib/study.ts          faze, grane, rotacija formi, ko sme šta
  src/lib/attempt-items.ts  upis rezultata po zadatku
  src/lib/csv.ts            izvoz: BOM, broj kolona, neutralizacija formula
  src/routes/               auth, quiz, exams, admin, research, export, health
  scripts/                  verify:*, migrate, seed, backup, probni-prolaz
artifacts/«predmet»-kviz/ React 19 + Vite + wouter + Tailwind v4
  public/images/            prilozi uz zadatke (šeme, karte, grafikoni)
lib/db/                   Drizzle šema + SQL migracije
docs/                     DEPLOY, ISTRAZIVANJE, PREPISIVANJE
```

`pnpm-workspace.yaml` nosi tri stvari koje se ne diraju:

- `minimumReleaseAge: 1440` — odbrana od supply-chain napada. **Ne isključivati.**
- `onlyBuiltDependencies` — bez toga `pnpm run` puca na `ERR_PNPM_IGNORED_BUILDS`
  (polje `pnpm` u `package.json` se u pnpm 11 ignoriše).
- `supportedArchitectures` — mora da sadrži i `win32-x64`, inače se lokalno ne
  pokreće ništa (`@esbuild/win32-x64 could not be found`).

---

## Komande

```bash
pnpm install
pnpm run typecheck
pnpm run build
```

Iz `artifacts/api-server`, ili sa `pnpm --filter @workspace/api-server run <x>`:

| Komanda | Šta radi |
|---|---|
| `verify:scoring` | struktura svih zadataka, bodovanje, i da tačan odgovor ne curi ka klijentu |
| `verify:exams` | isto za testove sa prethodnih ispita + zbir poena |
| `verify:tekst` | da nijedan tekst u kodu ne meša ćirilicu i latinicu |
| `verify:study` | nacrt studije: latinski kvadrat, veličine grupa, forme, pravila izvoza |
| `probni-prolaz` | ceo tok kroz pokrenut server, kao pravi ispitanici; briše za sobom |
| `migrate` | primenjuje SQL migracije iz `lib/db/migrations/` |
| `seed` | prvi admin nalog (`ADMIN_INITIAL_PASSWORD`) |
| `reset-password <korisnik>` | promena lozinke (`NEW_PASSWORD`) |
| `backup` | sve tabele u lokalni folder; posle svakog merenja |

Pre commit-a: `typecheck`, `verify:scoring`, `verify:exams`, `verify:tekst`.
Pre merenja još i `verify:study` i `probni-prolaz` (traži pokrenut server).

**Skripte koje diraju bazu moraju prve da urade `import "../src/lib/load-env"`**
— `@workspace/db` pri učitavanju traži `DATABASE_URL` i baca grešku ako ga nema.
Bez toga migracije tiho ne urade ništa, a tabele se ne naprave.

---

## Model zadatka

Osam tipova pokriva sve što se u zbirci pojavljuje:

`single` · `multi` · `fill` · `match` · `order` · `tf` · `pick` · `open`

- **`pick`** pokriva sve „подвуци / обој кружиће испод“ zadatke: tekst je isečen
  na žetone (reči, glasove ili rečenice), učenik bira podskup. Žetoni se prave
  od **celog teksta**, nikad samo od kandidata — inače se odgovor poklanja.
- **`open`** su zadaci slobodnog pisanja. **Server ih ne boduje** i ne ulaze u
  zbir; posle predaje se prikazuje model odgovora iz zbirke, a učenik se sam
  oceni. Automatsko bodovanje slobodnog teksta je nagađanje koje kvari
  statistiku.
- **`match`** sa „jedan naslov je višak“ dobija u desnoj koloni stavku
  „није ниједан од наведених“ i `extraRight: true`.

### Kad zadatak iz zbirke ne staje u tip

Redom, od najboljeg ka najgorem:

1. **Zadatak sa dva dela (А/Б)** → jedan `multi`, gde svaka ponuđena stavka nosi
   oznaku dela (`„А. …“`, `„Б. …“`). Oba dela ostaju bodovana.
2. **Traži se više odgovora, redosled nebitan** → jedno `fill` polje koje prima
   sve dozvoljene redoslede. Dva polja bi priznala i onoga ko isto upiše dvaput.
3. **Zbirka prihvata „bilo koja tri od pet“** → `open` uz model odgovora. Lista
   iz koje se bira tu ne radi: ako su sve ponuđene tačne, zadatak je „označi
   sve“; ako se dodaju netačne, sam odlučuješ šta zbirka nije rekla.
4. **Zadatak se piše rukom (prepis pisanim slovima)** → `open`. Oblik slova
   server ne vidi.

**Svako takvo prilagođavanje ide u komentar iznad zadatka, sa razlogom.**

### Šta se menja po predmetu

- `AREAS` i `LEVELS` u `src/data/types.ts`
- Tipovi zadataka koji se stvarno koriste — «БИОЛОГИЈА» verovatno traži više
  slika (šeme, ciklusi) i manje `pick`-a nad tekstom
- `public/images/` — prilozi; kod srpskog su bili plakat i rečnik, kod
  geografije će biti karte

---

## Pravila koja se ne krše

**Tačni odgovori ne izlaze sa servera pre nego što učenik odgovori.**
`sanitizeQuestion` gradi odgovor **polje po polje, nikad `{...q}`** — sa
spread-om bi svako novo polje u modelu tiho počelo da curi, i to se ne bi videlo
ni na jednom ekranu, tek u Network tabu. `verify:scoring` drži listu zabranjenih
polja; kad se doda polje sa tačnim odgovorom, dopunjava se i ta lista.

**Svaka ruta koja vraća tačan odgovor mora imati istu proveru prava.**
U srpskom je `POST /check` (provera jednog odgovora) ostao bez provere grane dok
su je `/questions` i `/attempts` imali — kontrolna grana je mogla da prođe kroz
sve brojeve zadataka i pročita celo rešenje. Kad dodaješ rutu, pitaj se vraća li
ona nešto što se ne sme videti unapred.

**Server je jedini koji boduje.** Klijent ne računa tačnost ni za prikaz.

**Nivo i oblast se čitaju iz zbirke, ne iz tela zahteva.** Server ih uzima sa
prvog zadatka u predaji i proverava da svi ostali pripadaju istom skupu — inače
bi učenik svoj rezultat upisao u bilo koju oblast.

**Vežbanje i ispit se ne mešaju.** Razlikuju se po `exam_key` (`NULL` =
vežbanje). Bodovanje im je različito (0/1 po zadatku naspram delimičnih poena),
pa je prosek preko oba besmislen.

**Izmišljeni testovi se ne unose.** Lista testova sa prethodnih ispita ostaje
prazna dok se ne unesu zvanični — učeniku bi izmišljen test delovao kao original.

**Migracije su idempotentne** (`IF NOT EXISTS`) i ne zavise od redosleda. Puštaju
se ručno, sa razmakom od nedelja, na bazu koja nije u istom stanju kao razvojna.

**Brojevi zadataka su brojevi iz zbirke.** Upisani su u već sačuvane pokušaje i
ne menjaju se.

---

## Aplikacija kao instrument istraživanja

Puni opis je u `docs/ISTRAZIVANJE.md`. Ovde samo ono što menja odluke u kodu.

Aplikacija ima dve uloge istovremeno — alat za učenje i instrument merenja — i
one se sukobljavaju. Ono što je dobro za učenje (vežbaj koliko hoćeš, vidi odmah
tačan odgovor, ponovi test) uništava merenje. **Kad se sukobe, prednost ima
merenje:** loš prikaz se popravi sutra, pogrešno prikupljen podatak nikad, jer
ispitanik kroz prvo merenje prolazi samo jednom.

| | Vežbanje (intervencija) | Merenje |
|---|---|---|
| Kad | kad god učenik hoće | samo kad istraživač otvori termin |
| Povratna informacija | odmah, uz objašnjenje | tek posle predaje |
| Broj pokušaja | neograničen | **jedan po fazi** |
| Uloga u studiji | nezavisna promenljiva („doza“) | zavisna promenljiva |

**Fazu, formu i pravo pristupa određuje server, nikad telo zahteva.** Inače bi
učenik svoj rad proglasio kojom hoće fazom, uzeo tuđu formu ili ponavljao test
dok ne ispadne dobro. Skrivanje dugmeta nije zaštita — provera stoji na putanji
(`canPractice`, `canMeasure`).

**`attempt_items` se piše uz svaki pokušaj.** Jedan red = jedan zadatak u jednom
pokušaju. Iz pokušaja se zna *koliko* je neko znao, odatle *šta* je znao — težina
stavke, diskriminativnost, i šta je zaboravljeno između dva merenja. Naknadno se
ne može rekonstruisati. **Planirati je od prvog dana.**

**Uravnoteženje formi latinskim kvadratom** (3 grupe × 3 faze). Bez toga se
težina testa meša sa fazom i pad se ne može pripisati zaboravljanju. Rotacionu
grupu dodeljuje server, u najmanju.

**Izvoz:** samo uz saglasnost, nikad ime — samo pseudonim. BOM na početku, broj
kolona proveren u kodu, vodeći `=`, `+`, `-`, `@` neutralisani.

**Etika:** učenici su maloletni — potpisana saglasnost roditelja i odobrenje
etičke komisije pre prikupljanja. IP adresa se ne beleži.

---

## Zamke na koje se već naletelo

### Zbirka i prepisivanje

- **Skenirani PDF nema tekstualni sloj.** `pdftotext` vraća praznu stranu; strane
  se renderuju u sliku (PyMuPDF) i čitaju vizuelno. Za nejasne kružiće i
  podvlačenja — isecanje regiona na 300+ dpi.
- **Proveri da skeniranje nije nepotpuno, PRE nego što počneš.** U srpskoj
  zbirci su nedostajale strane 140–141 (osam zadataka) — brojevi strana u
  podnožju idu 139 → 142. Otkriveno tek na kraju. Prođi kroz podnožja i traži
  rupe u numeraciji.
- **Duži doslovni odlomci iz objavljenih književnih dela znaju da budu prekinuti
  filterom sadržaja.** Zadaci prolaze (citiraju kratke isečke), celi odlomci ne.
  Rešenje: tekst dobija oznaku `ZA_LEPLJENJE` u `texts.ts`, `verify:scoring` na
  kraju izlaza nabraja šta čeka, a korisnik nalepi iz PDF-a. **Zadaci se pišu
  odmah** — oni su posao koji se ne može delegirati.
- **Ne praviti jedan fajl za ceo drugi deo.** U srpskom je `drugi-deo.ts` narastao
  na 4700 linija. Deliti po tekstu od početka: `drugi-deo/«naziv-teksta».ts`.

### Bodovanje i prikaz

- **Rezultat po oblasti se ne čita iz jednog pokušaja.** Oblasti se vežbaju
  odvojeno, pa „najbolji ukupni“ pokušaj po pravilu ne sadrži traženu oblast.
  Svaki pokušaj nosi `level` i `area`, a najbolji se traži među pokušajima te
  oblasti. Ova greška je u srpskom napravljena dvaput.
- **Brojilac i imenilac moraju biti isti skup.** Na početnoj je stajalo „urađeno
  37 od 211“ — urađeni zadaci su brojani kroz oba dela, a ukupno samo iz prvog.
- **Kad uvoziš zadatke iz drugog izvora, ista polja umeju da znače obrnuto**
  (`redosled[pozicija] = stavka` naspram `redosled[stavka] = pozicija`). Uvek
  napiši skriptu koja proverava da tačan odgovor zaista nosi sve poene.

### Tekst

- **Latinično slovo usred ćirilične reči je nevidljivo.** „прште“ i „пršte“
  izgledaju isto, a poređenje odgovora ih razlikuje. Ista greška je mesecima
  stajala u poruci za prijavu („корисничко **ime**“). `verify:tekst` češlja sve
  stringove u kodu; `verify:scoring` isto radi nad zadacima, i traži slovo iz
  **bilo kog** drugog pisma, ne samo latinice.

### Alati i okruženje

- **Lokalni build iz Git Basha traži `MSYS_NO_PATHCONV=1`.** Git Bash pretvara
  `BASE_PATH=/` u Windows putanju, pa Vite u `index.html` upiše
  `src="/Program Files/Git/assets/…"`. Stranica je bela, u konzoli stoji
  „Expected a JavaScript-or-Wasm module script… MIME type text/html“. Na Renderu
  (Linux) toga nema.
- **`preinstall` guard ne sme da koristi `sh -c`.** Radi u Git Bashu, ali u
  PowerShellu i cmd-u `sh` ne postoji, pa svako `pnpm install` sa izmenjenim
  `package.json` pukne pre nego što počne. Pisati ga kao `node scripts/…mjs`.
- **`Response.text()` po specifikaciji skida vodeći BOM.** Provera da izvoz ima
  BOM mora da gleda bajtove (`arrayBuffer`), inače uvek pada iako je BOM tu.
- **Nav sa `location.startsWith(href)` pali dva linka.** `/vezbanje/tekstovi`
  počinje sa `/vezbanje`. Svaka stavka trake izričito nabraja svoje ekrane.
- **Pokretanje servera van pnpm skripti traži ručno učitavanje `.env`** —
  `DATABASE_URL` i `SESSION_SECRET`.
- **Build traži `PORT` u okruženju**; bez njega puca sa porukom koja ne liči na
  uzrok.

---

## Redosled izgradnje

Ovim redom se najmanje prepravlja:

1. **Model podataka** — uključujući `attempt_items` i polja za fazu, granu i
   rotaciju. Ovo se najskuplje menja kasnije.
2. **Bodovanje na serveru** + skripta koja ga proverava nad svim zadacima
3. **Sanitizacija** — šta klijent sme da vidi pre odgovora, uz proveru u istoj
   skripti
4. Režim vežbanja
5. Podešavanja studije (faza, otvoren termin) i rotacija
6. Režim merenja
7. Izvoz i pregled popunjenosti
8. Rezervna kopija i poništavanje pokušaja
9. **Probni prolaz**, pa tek onda prvo pravo merenje

Prepisivanje zadataka ide paralelno, ali **tek pošto model i `verify:scoring`
stoje** — inače se 400 zadataka prepravlja ručno.

---

## Konvencije

- **Sav tekst u aplikaciji je srpski, ćirilica.** Bez mešanja pisama.
- Poređenje slobodno upisanih odgovora **ne izjednačava ćirilicu i latinicu** —
  na završnom ispitu se piše ćirilicom.
- **Komentari objašnjavaju *zašto*, ne *šta*.** Komentar koji prepričava kod je
  šum; komentar koji čuva razlog sprečava da se odluka poništi.
- Imena promenljivih i baze su engleska/latinična; samo tekst za korisnika je
  ćirilica.
- Poruke commit-a: prvi red šta, telo zašto — na srpskom.

---

## Šta ne dirati bez razloga

- Brojeve zadataka — to su brojevi iz zbirke i upisani su u sačuvane pokušaje.
- `SESSION_SECRET` — promena odjavljuje sve korisnike.
- Sastav formi pošto merenje počne — grupe tada nisu prošle kroz isti skup, a
  stari podaci se ne mogu popraviti.
- Ništa što menja bodovanje pošto učenici počnu da rade.

---

## Otvoreno (nasleđeno, rešiti u novom repou)

- `quiz_users.password_plain` čuva lozinku u čitljivom obliku da bi je nastavnik
  video u admin panelu. Učenici su maloletni. U novom repou **ne prenositi ovu
  kolonu** — ostaviti samo resetovanje lozinke.
