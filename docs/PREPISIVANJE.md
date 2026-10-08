# Stanje prepisivanja zbirke — biologija

Izvor: *Zbirka zadataka iz biologije, geografije, istorije, fizike i hemije za
završni ispit*, ZVKOV, školska 2025/2026, deo **BIOLOGIJA**, zadaci **1–120**
(knjiga str. 7–33). Sken je `Biologija.pdf` u korenu repoa (27 strana,
CamScanner, bez tekstualnog sloja; nije u gitu).

Uneto je **svih 120 zadataka**, doslovno kako stoje u knjizi. Tačan broj po
nivou i oblasti, i spisak zadataka čiji odgovor čeka proveru, u svakom trenutku
ispisuje:

```bash
pnpm --filter @workspace/api-server run verify:scoring
```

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

Sken 2025/26 **nema odeljak REŠENJA**. Zato svaki zadatak nosi `answerOrigin`:

| Poreklo | Zadataka | Značenje |
|---|---|---|
| `solutions-2019` | 68 | isti zadatak postoji u izdanju 2019/20; odgovor iz njegovih rešenja |
| `derived` | 52 | nov zadatak; odgovor izveden iz gradiva, čeka proveru |
| `solutions-2025` | 0 | proveren u rešenjima 2025/26 |

Izdanje 2019/20 je `Zbirka-zavrsni-Kombinovani.pdf` (Downloads): biologija je
na početku knjige, njena REŠENJA na PDF stranama 111–116, spisak šifara
standarda na PDF strani 140. Odgovor je prenošen po **tekstu** ponuđenog odgovora, ne po
slovu — redosled se između izdanja ponegde menja.

### Sporno — proveriti pre nego što učenici počnu

| Zadatak | Uzeto | Drugi mogući odgovor |
|---|---|---|
| 16 | sunđeri → pupljenje | regeneracija (fragmentacija) — sunđeri se razmnožavaju na oba načina |
| 32 | papir → reciklaža | papir se može i kompostirati |
| 50 | tačno 1, 2, 4 | 1, 2, 4 i 5 — ako zbirka „Mitare se“ računa kao zajedničko pticama i sisarima |

### Kako se proverava

1. Skenirati strane REŠENJA za biologiju iz zbirke 2025/26. Rešenja istorije
   počinju na strani 174 (zadatak 241), pa je biologija nekoliko strana ranije.
2. Za svaki zadatak sa spiska iz `verify:scoring`: ako se rešenje slaže,
   `answerOrigin` postaje `{ kind: "solutions-2025" }`. Ako se ne slaže, ispravlja
   se odgovor i u komentar iznad zadatka upisuje šta je bilo i zašto.
3. Poželjno je proći i 68 zadataka iz 2019/20 — rešenje se između izdanja
   retko menja, ali se menja.
4. `pnpm --filter @workspace/api-server test` i `verify:scoring` moraju proći.

**Pre nego što učenici počnu.** Promena tačnog odgovora posle toga menja značenje
već sačuvanih pokušaja (`attempt_items.is_correct`), a to se ne ispravlja.

## Prilagođavanja (svako stoji i u komentaru iznad zadatka)

- **5, 72, 94** — u knjizi je jedno polje unapred popunjeno (Б, Г, Д). Tip
  `order` traži mesto za svaku stavku, pa napomena ispod zahteva kaže šta je
  popunjeno.
- **21, 57** — dve kućice koje vode u istu: oba upisa idu u jedno polje koje
  prima oba redosleda (`eitherOrder`).
- **70, 104** — ponuđeni odgovori su crteži bez oznaka; svaki crtež je posebna
  slika sa kružićem ispod.
- **97** — kućice za upis u tabeli mitoza/mejoza (`fill` sa `table`).
- **100** — oznake hromozoma se pišu latiničnim X i Y, kao u šemi; prihvata se i
  ćirilično „ХХ“.
- **105** — slova se u knjizi upisuju u piramidu; ovde se za svakog člana bira
  nivo piramide (`match`), da se izbegne kucanje slova А/В, koja latinična
  tastatura daje kao drugačije znakove.
- **112** — red uz trihinelozu ostaje prazan (uzročnik je valjkasti crv, nema ga
  među kolonama) — tip `grid`, kao i u rešenju 2019/20.
- Podebljano u knjizi (negacije: „**не живи**“, „**нису**“) piše se između
  zvezdica i tako se i prikazuje.

## Ispravke teksta

- **42** — u knjizi „?.“ na kraju zahteva; tačka izostavljena.
- **61** — desna ivica skena odsečena („реагова…“, „Успостав…“, „нив…“); krajevi
  reči dopunjeni po smislu.
- **94** — prva stavka glasi „примају драж“ (jednina), kako stoji u knjizi.
- **118** — u knjizi „коцентрисано“; ispravljeno u „концентрисано“.

## Slike

Prilozi su isečeni iz PDF-a na 200 dpi u
`artifacts/biologija-kviz/public/images/zadatak-NNN.png`. Isečci namerno ne
obuhvataju kružiće za odgovor — primerak je mestimično popunjen.

Nisu preneti:

- **20** — pored zadatka je na skenu škrabotina hemijskom, ne crtež iz knjige.
- **74** — pored crteža orke i ajkule su rukom upisani odgovori („плућа“,
  „шкрге“). Zahtev je razumljiv i bez crteža.

`verify:scoring` pada ako zadatak pokazuje na sliku koje nema na disku.
