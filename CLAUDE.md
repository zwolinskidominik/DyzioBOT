# CLAUDE.md — Deezy Bot (DeezyBOT)

> Czytaj NA POCZĄTKU każdej sesji. Pełna dokumentacja: `docs/` · Master ref: `AGENTS.md`
>
> **Przekazywanie pracy między agentami:** na start przeczytaj `docs/handoff/CURRENT_TASK.md` (bieżące zadanie i następny krok), `DECISIONS.md` i `PROJECT_CONTEXT.md`; na koniec sesji zaktualizuj je według `docs/handoff/README.md`. Ten plik obowiązuje także innych agentów (ChatGPT/Codex) - `AGENTS.md` do niego odsyła.

---

## 0. Bezpieczeństwo — priorytet nadrzędny

**Przed każdą nową funkcją: ochrona przed poniższymi zagrożeniami ma pierwszeństwo przed feature'ami.** Pełny threat model: `docs/SECURITY.md`. To nie jest lista do przeczytania raz — pilnuj tych punktów przy KAŻDEJ zmianie w bocie i dashboardzie, nie tylko gdy ktoś o to poprosi:

- **IDOR / brak scope'u `guildId`** — bot: każda query Mongoose ma `guildId` w filtrze. Dashboard: każda trasa `api/guild/[guildId]/**` woła `requireGuildAccess(session, guildId)` (z `@/lib/requireGuildAccess`) zaraz po standardowym sprawdzeniu sesji — nowa trasa bez tego to od razu luka.
- **Mass assignment** — nigdy `{...body}` (albo `new Model(body)`) prosto do zapisu w bazie. Zawsze explicit whitelist pól — destrukturyzuj konkretne klucze albo waliduj Zod schematem, zwłaszcza gdy pole ma sensowny zakres (liczby, enumy, kolory hex).
- **XSS** — żaden tekst pochodzący od użytkownika (treści wiadomości, configi, nazwy) nie trafia do `innerHTML` / `dangerouslySetInnerHTML` bez escapowania HTML.
- **Command injection** — żaden user input nie trafia do `exec()` / budowanej stringiem komendy shell czy FFmpeg. Zawsze `execFile`/`spawn` z tablicą argumentów, nigdy interpolacja stringów.
- **NoSQL injection** — `mongoose.set('sanitizeFilter', true)` musi być aktywne w połączeniu z bazą, i po stronie bota, i po stronie dashboardu.
- **Mass-mention** — każda wiadomość Discorda zawierająca tekst configurowalny przez usera/admina (powitania, QOTD, tickets, reaction-roles, giveaway) ustawia `allowedMentions: { parse: [] }`, chyba że wzmianka jest jawnie zamierzona (np. ping roli z configu — wtedy explicit `roles: [roleId]`).
- **`ownerOnly` scentralizowane** — komendy właściciela bota sprawdzają `OWNER_IDS` przez wspólny mechanizm (`ICommand.options.ownerOnly` + `CommandHandler`), nie ręcznym `if` wklejanym per-komenda — łatwo o tym zapomnieć w nowej komendzie.
- **Upload plików** (emoji, gify, obrazki) — limit rozmiaru wymuszony PRZED zapisem, limit liczby plików per-guild (z czyszczeniem starych), sanityzacja nazwy pliku (odrzucaj `..`, `/`, `\`).
- **Sekrety** — nigdy w logach ani w kodzie, tylko przez `.env` (gitignored) — patrz zakaz czytania `.env` niżej.

Jeśli dokumentacja (`docs/SECURITY.md` i inne) opisuje jakieś zabezpieczenie jako gotowe — **zweryfikuj, że ono faktycznie istnieje w kodzie**, zanim uznasz temat za zamknięty. Dokumentacja i kod tu już się rozjeżdżały (IDOR i `sanitizeFilter` były opisane jako wdrożone, a nie były).

---

## Stack

| Warstwa | Technologia |
|---|---|
| Bot | Node.js 22 LTS · TypeScript strict · discord.js v14 · CommonJS |
| ORM | Mongoose 9 + Typegoose 13 — modele w `src/models/` |
| DB | Własne MongoDB w Dockerze na VPS (`mongo` w `docker-compose.yml`; multi-tenant — każda query **MUSI** mieć `guildId`) |
| Serwisy | Plain functions → `ServiceResult<T>` (nigdy throw na zewnątrz) |
| Logger | Winston — wyłącznie `logger.*`, zero `console.*` |
| Testy | Jest 30 + ts-jest + `mongodb-memory-server` |
| Dashboard | Next.js App Router + NextAuth Discord OAuth2 + Shadcn/ui + Redis |

---

## Komendy

```bash
npm run check:types   # tsc src + tsc tests — ZAWSZE przed commitem
npm test              # Jest
npm run test:coverage # min 90% statements/functions/lines, 80% branches
npm run build         # tsc build
npm run dev           # nodemon
npm run sync-commands # rejestracja slash commands w Discord
```

---

## Changelog na serwer wsparcia

**Jeden zbiorczy changelog dziennie** (ustalone z Dominikiem). Po każdym wdrożeniu na produkcję (bot lub dashboard) zmiany widoczne dla użytkowników dopisuj do `ops/changelog-pending.md` - **nic nie wysyłaj od razu**. Gdy Dominik napisze „koniec dnia” (albo o to poprosi), złóż z pliku jeden changelog, wyślij go przez bota na `#changelog` i wyczyść plik. Dni bez wdrożeń = brak wpisu.
Wyjątki wysyłane od razu: poważne błędy zauważalne dla użytkowników, bezpieczeństwo, zmiany wymagające działania od administratorów serwerów. Duże funkcje dodatkowo dostają ogłoszenie na `#announcements`.

Format zbiorczego wpisu na kanał `#changelog` serwera wsparcia (Deezy • Support):
- najpierw 🇵🇱 Polski, pod nim 🇬🇧 English (ustalone z Dominikiem),
- w bloku kodu (żeby dało się skopiować 1:1), max ~2000 znaków,
- konkretnie, językiem użytkownika — co się zmieniło dla niego, bez nazw plików i szczegółów technicznych,
- podział: ✨ New / 🔧 Changed / 🐛 Fixed (pomiń puste sekcje), data wdrożenia w nagłówku,
- punkty jako lista markdown Discorda (`- ` na początku linii), nie ręcznie wpisane `•`,
- odstępy: pusta linia między nagłówkiem a językiem, językiem a sekcją i między sekcjami; zaraz pod nagłówkiem `##` Discord zjada pustą linię, więc tam wstaw linię `** **` (pusty pogrubiony tekst = widoczny odstęp),
- nigdy gołe `@everyone`/`@here`/wzmianki ról w treści — zawsze w backtickach (`` `@everyone` ``), żeby nikogo nie spingować przy wklejaniu.
Zmiany czysto wewnętrzne (refaktor, testy, CI) pomijaj.
- Przykład formatu (wzorzec do kopiowania):
  ```
  ## 📝 Changelog | DD.MM.RRRR
  ** **
  🇵🇱 **Polski**

  ✨ **Nowe**
  - …

  🐛 **Poprawione**
  - …

  🇬🇧 **English**

  ✨ **New**
  - …

  🐛 **Fixed**
  - …
  ```
- Wysyłka: Dominik wkleja go przez `/say` na `#changelog` (tryb embed: puste/`off`; embed tylko gdy >2000 znaków). Changelog podawaj dopiero dla zmian, które są już (albo właśnie będą) na produkcji — jeśli coś czeka na commit/deploy, powiedz to wprost.

## Serwer wsparcia (Deezy • Support) — prowadzę go za Dominika

Claude prowadzi serwer wsparcia w imieniu Dominika (przez Claude in Chrome na koncie Chickenen + API dashboardu deezy.cc z tej samej karty). Zakres:
- **Każda zmiana bota/dashboardu na produkcji** → przygotuj treść: drobne zmiany = `#changelog`; większe funkcje, przerwy techniczne, zmiany regulaminu/polityki = dodatkowo `#announcements`. Publikuj przez bota (`/say`), po wdrożeniu — nie przed.
- **Aktualność treści**: regulamin (`#rules`), FAQ (`#faq`), panel ticketów — gdy zmiana w bocie je dezaktualizuje (nowa funkcja, zmieniony link, nowy kanał), popraw je w tym samym kroku.
- **Konfiguracja Deezy na tym serwerze** (logi, Anti-Spam, tickety, poziomy, autorole itd.) i ustawienia Discorda (kanały, role, uprawnienia) — utrzymuj spójne, po zmianach sprawdzaj realnie (API/zrzut ekranu).
- **Granice**: nie usuwam wiadomości (prosimy Dominika); zanim coś spinguje (`@everyone`, role) — pytam; akceptacja regulaminów/warunków tylko za wyraźną zgodą. Jeśli Chrome nie działa — podaję gotowe treści do wklejenia.

Kluczowe ID (guild `1563365696153329766`):
- kanały: rules `1563365697357221993` · announcements `1563365697357221994` · changelog `1563365697357221995` · faq `1563365697357221996` · help-en `1563365697357221998` · pomoc-pl `1563365697587904666` · suggestions `1563365697587904667` · bug-reports `1563365697587904668` · ticket (panel) `1563561771053097021` · general `1563365697587904665` · staff-chat `1563365697784913933` · logs `1563365697784913937`
- kategorie: TICKETS `1563561705978597376` · STATS `1563365697969459271`
- role: Administrator `1563365696459509852` · Support `1563365696459509850` · Member `1563365696153329769` · Bot `1563365696153329768`

## Serwer wsparcia (Deezy • Support) — treści

- Każda treść publikowana na serwerze wsparcia (regulamin, FAQ, ogłoszenia, changelog): **polski na górze, angielski pod nim**, oba z flagą (🇵🇱 / 🇬🇧).
- Stałe treści na osobnych wiadomościach (`#rules`, `#faq`): wysyłaj najpierw wiadomość 🇵🇱, potem 🇬🇧, żeby angielski był na dole (tam Discord otwiera kanał). Podgląd linku (deezy.cc) tylko w angielskiej wiadomości; w polskiej wszystkie linki w `<...>`. W jednej wiadomości (changelog, ogłoszenie) też 🇵🇱 nad 🇬🇧.
- Oficjalne treści publikuje **bot** (`/say`, panel ticketów z dashboardu), nie konto właściciela.
- Grafiki/bannery (np. ticketów) po angielsku.
- **Markdown Discorda zamiast własnych znaków**: listy przez `- ` (punktory), numeracja `1. `, nagłówki `#`/`##`/`###`, pogrubienie `**`. **Nigdy długich myślników/pauz (`—`, `–`)** ani innych „typograficznych” znaków, które zdradzają tekst pisany przez AI; zamiast nich zwykły `-`, dwukropek albo nowa linia. Treści mają brzmieć jak pisane przez Dominika, nigdy nie sugerować AI.
- **Podglądy linków (miniaturki)** działają tylko w zwykłych wiadomościach, nie w embedach. Jeśli zależy nam na podglądzie (np. deezy.cc, status), wysyłaj zwykłą wiadomość (`/say` z embed `off`); duplikaty podglądów w kolejnych wiadomościach wyłączaj, owijając link w `<...>`.
- `-#` (subtext) nie działa w embedach — tam rozdzielaj języki flagami i pustą linią.
- Wzorując się na cudzym serwerze (np. regulamin StartIT) — przejmuj układ i formę, treść pisz własną pod Deezy (bez kopiowania 1:1).

## Do zrobienia później (pamiętaj)

- **Adres do korespondencji** w `dashboard-nextjs/src/lib/legal.ts` (`postalAddress`, teraz `null` - dokumenty pomijają ten fragment, baner „wersja robocza" wyłączony). Uzupełnić, gdy Dominik założy skrytkę pocztową, **najpóźniej przed startem wersji płatnej** (art. 5 ustawy o świadczeniu usług drogą elektroniczną). Przypomnij o tym przy pracach nad premium.

## Commity

- Wiadomości commitów **po angielsku**, prefiks `feat:`/`fix:`/`chore:` (commitlint zablokuje inne).
- Treść (opis w środku wiadomości) też po angielsku — nie mieszaj z polskim, nawet jeśli reszta konwersacji jest po polsku.

---

## Wzorce kodu (twarde zasady)

### ServiceResult — jedyny sposób zwracania z serwisu

```typescript
import { ServiceResult, ok, fail } from '../types/serviceResult';

async function doSomething(guildId: string, userId: string): Promise<ServiceResult<Thing>> {
  try {
    const data = await ThingModel.findOne({ guildId, userId }); // ZAWSZE guildId
    if (!data) return fail('NOT_FOUND', 'Nie znaleziono.');
    return ok(data);
  } catch (err) {
    logger.error('doSomething failed', { guildId, err });
    return fail('INTERNAL_ERROR', 'Błąd serwera.');
  }
}

// Caller ZAWSZE sprawdza ok przed data
const result = await doSomething(guildId, userId);
if (!result.ok) {
  await interaction.reply({ embeds: [createErrorEmbed(result.message)], flags: MessageFlags.Ephemeral });
  return;
}
const thing = result.data;
```

### Modele Typegoose

```typescript
@modelOptions({ schemaOptions: { timestamps: true, collection: 'things' } })
@index({ guildId: 1, userId: 1 }, { unique: true })
class Thing {
  @prop({ required: true, type: () => String }) guildId!: string;
  @prop({ required: true, type: () => String }) userId!: string;
}
export const ThingModel = getModelForClass(Thing);
```

- Atomowe update: `findOneAndUpdate` z `$inc`/`$set` + `{ returnDocument: 'after', upsert: true }` (opcja `new` jest przestarzała w Mongoose)
- **NIGDY nie aktualizuj salda bezpośrednio** — zawsze przez `EconomyTransaction` (ledger)

### Komendy Discord

```typescript
const command: ICommand = {
  data: new SlashCommandBuilder().setName('balance').setDescription('...'),
  options: { cooldown: 5, guildOnly: true },
  async run({ interaction }: ICommandOptions) {
    const result = await economyService.getBalance(interaction.guildId!, interaction.user.id);
    if (!result.ok) {
      await interaction.reply({ embeds: [createErrorEmbed(result.message)], flags: MessageFlags.Ephemeral });
      return;
    }
    await interaction.reply({ embeds: [createBalanceEmbed(result.data)] });
  },
};
export default command;
```

---

## Zakazy (lista absolutna)

```
❌ console.*          — tylko logger.*
❌ any                — TypeScript strict
❌ find({}) bez guildId — zawsze scope do tenanta
❌ ServiceResult ignorowany — sprawdź ok przed data
❌ float dla pieniędzy — wallet/bank to INTEGER (całe żetony)
❌ as X cast          — użyj type guard
❌ hardcoded tokeny   — tylko przez env
❌ aktualizacja salda bez EconomyTransaction — zawsze ledger
❌ npm install bez sprawdzenia stack
❌ *.md podsumowania bez prośby
❌ {...body} prosto do zapisu w bazie — zawsze explicit whitelist pól
❌ innerHTML / dangerouslySetInnerHTML z user inputem bez escapowania
❌ nowa trasa api/guild/[guildId]/** bez requireGuildAccess
❌ ownerOnly sprawdzane ręcznym if — użyj ICommand.options.ownerOnly
❌ wiadomość z user-configurowalnym tekstem bez allowedMentions: { parse: [] }
```

---

## Bot ↔ Dashboard — spójność

Dashboard (`dashboard-nextjs/`) w wielu miejscach **duplikuje** kształt tego, co bot faktycznie wysyła na Discorda (treść embedów, nazwy/kolejność pól, obecność miniaturki avatara). To osobny kod — zmiana w bocie NIE aktualizuje dashboardu automatycznie.

Po każdej zmianie w bocie wpływającej na to, co widzi użytkownik na Discordzie (treść embeda logu, nazwy/kolejność pól, współdzielone helpery jak `moderatorField`/`guildFooter`, nowe lub zmienione zdarzenie logu) sprawdź, czy trzeba zaktualizować:

- `dashboard-nextjs/src/app/(dashboard)/[guildId]/logs/page.tsx` — `LOG_EVENT_CONFIGS` (`previewHeading`, `previewAvatar`, kolor) i `PREVIEW_FIELDS` (panel „Podgląd na żywo”) muszą odzwierciedlać realny embed z `src/events/**/log*.ts`.
- inne moduły dashboardu mockujące/odzwierciedlające dane bota (np. Anti-Spam, Narzędzia) — jeśli zmieniasz kontrakt/format po stronie bota, ich podglądy też mogą się rozjechać.
- **Wzmianki w podglądzie**: wszędzie tam, gdzie realny embed bota zawiera wzmiankę użytkownika/kanału/roli, podgląd MA wyglądać tak samo jak na Discordzie (podświetlony „pill”), nie jako zwykły tekst. W `logs/page.tsx` używaj składni `<@Nazwa>` (użytkownik), `<#Nazwa>` (kanał/wątek), `<@&Nazwa>` (rola) w treściach `previewHeading`/`previewBody`/wartościach pól — `renderMentionText()` automatycznie zamieni je na podświetlone wzmianki. Wyjątek: pola z `code: true` (bloki kodu) — tam Discord nie parsuje markdownu, więc mentions zostają jako zwykły tekst.

Jeśli zmiana dotyczy wyłącznie bota i dashboard niczego nie mockuje/nie odzwierciedla — pomiń ten krok, ale zaznacz to jawnie w odpowiedzi (np. „dashboard nie wymaga zmian, bo X”).

---

## Kolory dla ekonomii (`src/config/constants/colors.ts`)

```typescript
ECONOMY, ECONOMY_WIN, ECONOMY_LOSE, ECONOMY_NEUTRAL,
GAMBLING, DAILY, SHOP, ROB_SUCCESS, ROB_FAIL
```

---

## Wdrożenie (automatyczne)

Push na `main` → GitHub Actions (`.github/workflows/ci-deploy.yml`): typecheck + testy bota i/lub dashboardu (tylko części, których dotyczą zmiany) → po zielonych testach SSH na VPS, gdzie klucz ma wymuszoną komendę `ops/deploy/deploy.sh` (`git merge --ff-only` + `docker compose up -d --build` tylko zmienionych usług + sprawdzenie, czy kontenery działają). Nie każ Dominikowi ręcznie robić `git pull`/`docker compose` na VPS — wystarczy push. Lokalne zmiany/commity na VPS blokują wdrożenie (celowo).

---

## Aktualny cel: angielska wersja bota

Zapowiedziana na `#announcements`. Ustalenia z Dominikiem:
- **Język = ustawienie serwera** (`GuildSettings.language`, dashboard → Ustawienia) dla wszystkich odpowiedzi bota, także ephemeral. Nowe serwery: z `guild.preferredLocale` (`initGuildLanguage`), istniejące bez ustawienia = `pl`. Odczyt: `getGuildLanguage(guildId)` z `src/i18n/guildLanguage.ts` (cache 60 s).
- **Teksty**: słowniki per moduł w `src/i18n/messages/*.ts` przez `defineMessages({ pl, en })` (PL wzorem, EN musi mieć te same klucze - pilnuje typecheck), każdy nowy słownik dopisz do `src/i18n/catalogs.ts` (test kompletności i braku polskich znaków w EN). Odmiana: `plural()` / `pluralEn()`. Logi (`logger.*`) zostają po polsku.
- **Nazwy komend: angielskie wszędzie, bez wyjątków** (także na GameZone) - bez polskich `setNameLocalizations`; opisy komend i opcji z tłumaczeniem PL (`setDescriptionLocalizations`). Zmiana nazwy komendy = migracja nazw w `CommandConfig` (wyłączone komendy w dashboardzie) i aktualizacja `/help` oraz list komend w dashboardzie.
- **Gry słowne (Wordle, wisielec, QOTD, ciekawostki, 8ball) na serwerach EN na razie ukryte** (`commonMessages.notAvailableInLanguage`), angielskie bazy później.
- Etapy: 0 fundament ✅ → 1 wspólne komunikaty + nazwy/opisy komend + EN w dashboardzie → 2 moduły admina (moderacja i logi razem z podglądami w dashboardzie, tickety, powitania, poziomy, giveaway, sugestie, urodziny, invite tracker, kanały tymczasowe, statystyki, Wrapped) → 3 gry → 4 szablony domyślne, daty/liczby, ogłoszenie i FAQ.
- Minecraft (tylko GameZone) zostaje po polsku. Treści wpisane przez adminów nie są tłumaczone.

---

## Odłożone: System Ekonomii (po angielskiej wersji bota)

Szczegółowy plan: `docs/ECONOMY_PLAN.md`

### Architektura

```
Economy (konto) + EconomyTransaction (ledger) + EconomyConfig (per-guild)
```

Konto ma: `wallet` · `bank` · `netWorth` · `totalEarned/Spent/Won/Lost`  
            · `dailyStreak` · `weeklyStreak` · `monthlyStreak` · `economyLevel` · `reputation`

Ledger: **każda** operacja = wpis w `EconomyTransaction`. Nigdy direct update salda.

### Fazy (kolejność)

**Faza 1 — Core** (zacznij tutaj)
- [ ] `Economy.ts` · `EconomyTransaction.ts` · `EconomyConfig.ts`
- [ ] `economyService.ts` — getOrCreateWallet, deposit, withdraw, send, getLeaderboard
- [ ] `/balance` · `/deposit` · `/withdraw` · `/send` · `/leaderboard`
- [ ] Testy >90% coverage

**Faza 2 — Zarabianie**
- [ ] `/daily` (streak) · `/weekly` · `/monthly` · `/work` · `/crime` · `/rob`
- [ ] `/beg` · `/search` · `/fish` · `/hunt` · `/mine`

**Faza 3 — Hazard** (canvas + FFmpeg animacje)
- [ ] `/coin-flip` · `/dice` · `/slots` (animacja MP4) · `/blackjack` (buttons)
- [ ] `/roulette` · `/higher-lower` · `/wheel` · `/coin-war` (PvP)
- [ ] `economyVideoRenderer.ts` — canvas 500×140px → FFmpeg ultrafast pipe → MP4

**Faza 4 — Sklep**
- [ ] `ShopItem.ts` · `InventoryItem.ts`
- [ ] `/shop` · `/buy` · `/sell` · `/inventory` · `/use` · `/give`
- [ ] `/open` (lootbox, animacja jak DisGo) · `/market` · `/auction` · `/bid`

**Faza 5 — Profil**
- [ ] `/profile` · `/stats` · `/history` · `/networth` · `/rank` · `/richest`

**Faza 6 — Questy i Osiągnięcia**
- [ ] `Quest.ts` · `Achievement.ts`
- [ ] `/quest` · `/missions` · `/claim` · `/achievements`

**Faza 7 — Prestige i Poziomy**
- [ ] `/level` (economy level, osobny od XP) · `/prestige`

**Faza 8 — Social / PvP**
- [ ] `/rps` · `/duel` · `/horse-race` · `/lottery` · `/jackpot` · `/trade`

**Faza 9 — Administracja**
- [ ] `/add-money` · `/remove-money` · `/reset-user` (adminOnly)
- [ ] Anti-abuse: rate limits, inflation monitor, alt detection

**Faza 10 — Dashboard**
- [ ] Panel admina: config waluty, nagrody, sklep, anti-abuse, audit log

### Nowe serwisy

```
src/services/
  economyService.ts       — core finansowe (atomowe $inc)
  gamblingService.ts      — hazard + house edge
  shopService.ts          — sklep, buy/sell/inventory
  questService.ts         — questy i misje
  achievementService.ts   — osiągnięcia

src/utils/
  economyVideoRenderer.ts — canvas + FFmpeg → MP4 dla slots/lootbox
  economyEmbeds.ts        — createBalanceEmbed, createShopEmbed etc.
```

---

## Struktura plików (quick-ref)

```
src/
  commands/
    economy/    — balance, deposit, withdraw, send, leaderboard, daily, weekly,
                  monthly, work, crime, rob, beg, search, fish, hunt, mine,
                  shop, buy, sell, inventory, use, give, open, market, auction,
                  bid, profile, stats, history, rank, quest, missions, claim,
                  achievements, level, prestige, pay, richest, networth, add-money,
                  remove-money, reset-user
    gambling/   — coin-flip, dice, slots, blackjack, roulette, higher-lower,
                  wheel, coin-war, rps, duel, horse-race, lottery, jackpot
    fun/        — 8ball, wisielec, wordle, meme itp.
    admin/      — ownerOnly komendy
    misc/       — pogoda, ciekawostka
    moderation/ — warn, role
    user/       — level (XP), toplvl
  models/
    Economy.ts · EconomyTransaction.ts · EconomyConfig.ts
    ShopItem.ts · InventoryItem.ts · Achievement.ts
    Quest.ts · AuctionItem.ts
    (+ istniejące: Level, Giveaway, Ticket, etc.)
  services/
    economyService.ts · gamblingService.ts · shopService.ts
    questService.ts · achievementService.ts
    (+ istniejące: xpService, giveawayService, etc.)
  utils/
    economyVideoRenderer.ts · economyEmbeds.ts
    (+ istniejące: embedHelpers, cooldownHelpers, logger, etc.)
```
