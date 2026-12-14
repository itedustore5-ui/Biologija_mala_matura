# Stanje prepisivanja zbirke — biologija

Izvor: *Zbirka zadataka iz biologije, geografije, istorije, fizike i hemije za
završni ispit*, ZVKOV, školska 2025/2026, deo **BIOLOGIJA**, zadaci **1–120**
(knjiga str. 7–33). Sken je `Biologija.pdf` u korenu repoa (27 strana,
CamScanner, bez tekstualnog sloja; nije u gitu).

Uneto je **svih 120 zadataka**, doslovno kako stoje u knjizi — i sa
štamparskim greškama (42, 118). Tačan broj po nivou i oblasti i poreklo
odgovora ispisuje:

```bash
pnpm --filter @workspace/api-server run verify:scoring
```

Drugi sken iste knjige (`Scanned_20261214-2115.pdf`, 38 strana, decembar 2026)
ima i zadatke i **REŠENJA** (knjiga str. 155–163). Tekst svih zadataka je
upoređen reč po reč sa tim skenom; strane sa zadacima 65–69 i 81–85 su na
njemu zamućene, pa za njih važi prvi sken.

## Nivoi i oblasti

Zbirka ne piše naslove nivoa i oblasti, ali zadaci idu redom po šiframa
obrazovnih standarda. U izdanju 2019/20 to se vidi iz „Spiska zadataka sa
šiframa standarda“ (1–43 BI.1, 44–76 BI.2, 77–112 BI.3; u svakom nivou oblasti
1–5 redom). Isti zadaci u 2025/26 daju granice:

| Nivo | Zadaci | Oblasti (1–5) |
|---|---|---|
| osnovni | 1–47 | 1–5 · 6–14 · 15–24 · 25–33 · 34–47 |
| srednji | 48–82 | 48–51 · 52–61 · 62–67 · 68–77 · 78–82 |
| napredni | 83–120 | 83–87 · 88–96 · 97–103 i 120 · 104–111 · 112–119 |

Zadatak 120 je po sadržaju iz oblasti 3 (varijabilnost populacije), kao što je
u izdanju 2019/20 poslednji zadatak (112) nosio BI.3.3.6. Ako zbirka 2025/26 na
kraju ima spisak šifara standarda, granice i polje `standard` treba proveriti
prema njemu.

## Odakle su tačni odgovori

Svih 120 odgovora je provereno u rešenjima zbirke 2025/26 (knjiga str.
155–163) i svi nose `answerOrigin: { kind: "solutions-2025" }`. Ranije sporni
zadaci su rešenjima razrešeni ovako:

| Zadatak | Po rešenjima |
|---|---|
| 16 | sunđeri → pupljenje (str. 156) |
| 32 | papir → samo reciklaža |
| 50 | А, Б, Г — „Митаре се“ nije zajednička osobina (str. 159) |

Ako se odgovor ikad menja: **pre nego što učenici počnu.** Promena tačnog
odgovora posle toga menja značenje već sačuvanih pokušaja
(`attempt_items.is_correct`), a to se ne ispravlja.

## Prilagođavanja (svako stoji i u komentaru iznad zadatka)

- **5, 53, 72, 94** — lanac kućica (5, 94) ili kružića (53, 72) sa
  strelicama, kao u knjizi; učenik u svako polje bira slovo. Polje koje je u
  knjizi već popunjeno (5: Б, 72: Г, 94: Д) stoji popunjeno (`prefilled`).
  Na telefonu užem od 440px lanac teče odozgo nadole.
- **21, 57** — šema se crta kao u knjizi (`chain`), umesto slike prazne šeme.
  Dve kućice koje vode u istu su jedno polje koje prima oba redosleda
  (`eitherOrder`, `picks: 2`).
- **1, 9, 21, 57, 100** — gde knjiga sama nudi reči ili brojeve, učenik ih
  bira sa spiska (`choices`) umesto da kuca. Reč na liniji u 57 se kuca, jer
  je knjiga ne nudi.
- **70, 104** — ponuđeni odgovori su crteži bez oznaka; svaki crtež je posebna
  slika sa kružićem ispod.
- **97** — kućice za upis u tabeli mitoza/mejoza (`fill` sa `table`).
- **105** — slova se u knjizi upisuju u piramidu; ovde se za svakog člana bira
  nivo piramide (`match`), da se izbegne kucanje slova А/В, koja latinična
  tastatura daje kao drugačije znakove.
- **112** — red uz trihinelozu ostaje prazan (uzročnik je valjkasti crv, nema ga
  među kolonama) — tip `grid`, kao i u rešenju 2019/20.
- Podebljano u knjizi (negacije: „**не живи**“, „**нису**“) piše se između
  zvezdica i tako se i prikazuje.

## Tekst kao u knjizi

Tekst se ne ispravlja, ni kad u knjizi ima grešku:

- **42** — zahtev završava sa „?.“, kako stoji u knjizi.
- **94** — prva stavka glasi „примају драж“ (jednina), kako stoji u knjizi.
- **118** — „коцентрисано“, kako stoji u knjizi.

## Slike

Prilozi su isečeni iz PDF-a na 200 dpi u
`artifacts/biologija-kviz/public/images/zadatak-NNN.png`. Isečci namerno ne
obuhvataju kružiće za odgovor — primerak je mestimično popunjen.

Crtež orke i ajkule (**74**) je isečen sa drugog skena; rukom upisane reči
(„плућа“, „шкрге“, „конвергенција“) su uklonjene, sam crtež nije menjan.

Nije prenet:

- **20** — pored zadatka je na skenu škrabotina hemijskom, ne crtež iz knjige.

`verify:scoring` pada ako zadatak pokazuje na sliku koje nema na disku.

## Testovi sa završnih ispita (2023–2026)

Izvor: zvanični testovi iz biologije i uputstva za pregledanje (ZVKOV), u
`testovi iz prethodnih godina/` (u gitu od komita 89b46fd). PDF-ovi imaju tekstualni sloj,
pa je tekst preuzet iz njega, a ne prekucan. Uneto skriptom
`scripts/import-exam.mjs` u `artifacts/api-server/src/data/exams/`.

| Test | Ključ | Zadataka |
|---|---|---|
| 2023, jun | `zavrsni-2023-jun` | 20 |
| 2024, jun | `zavrsni-2024-jun` | 20 |
| 2025 | `zavrsni-2025` (rok nije naveden u fajlu) | 20 |
| 2026, jun | `zavrsni-2026-jun` | 20 |

- Tekst je proveren mašinski: svaka rečenica i svaki ponuđeni odgovor postoje u
  PDF-u testa, a tačan odgovor svakog zadatka sa jednim tačnim odgovorom stoji u
  ključu pod istim brojem. Zadaci sa tabelom i više tačnih odgovora provereni su
  ručno prema ključu.
- Na tri mesta PDF ima latinično slovo usred ćirilične reči („митоxoндрија“,
  „Koја“, „кружићe“); upisano je ćirilično, izgleda isto.
- Slike: 2023/5 (hromozom), 2024/4 (sistem za varenje), 2024/14 (oplođenje),
  2026/18 (šema mejoze) — izvučene iz PDF-a u originalnoj rezoluciji.
- Bodovanje po zvaničnom uputstvu: svaki zadatak najviše 1 bod; 0,5 boda samo
  gde ključ kaže „dva tačna odgovora i nijedan netačan – 0,5 bodova“
  (`halfCredit`). Jedna pogrešno označena stavka poništava pola boda.
- Ključevi nemaju objašnjenja — objašnjenja su napisana za aplikaciju.
- Testovi ne navode nivo ni oblast. Oblast je određena po sadržaju zadatka, a
  nivo je zamena („srednji“) koju upisuje skripta — u analizi po nivoima ove
  stavke ne računati.
- Na svakoj strani testa stoji da se testovi ne smeju umnožavati ni javno
  objavljivati bez saglasnosti ZVKOV-a.
