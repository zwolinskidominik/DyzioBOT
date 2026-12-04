# Stan projektu (stan na 2026-11-30)

Deezy (DeezyBOT) - publiczny bot Discord + panel deezy.cc. Właściciel: Dominik (konto Discord „Chickenen”).
Repo: `zwolinskidominik/DyzioBOT` (publiczne, AGPL-3.0). Lokalnie: `C:\Dyzio\Deezy` (Windows).

## Części systemu

| Część | Gdzie | Uwagi |
|---|---|---|
| Bot | `src/` - Node 22, TypeScript, discord.js v14, Typegoose | Komendy globalne + kilka tylko dla wybranych serwerów (`restrictedGuildIds`) |
| Dashboard | `dashboard-nextjs/` - Next.js App Router, NextAuth Discord, Redis | deezy.cc; i18n PL/EN w `src/i18n/` |
| Baza | Własne MongoDB 8.2 w Dockerze na VPS (replica set, dane na zaszyfrowanym wolumenie) | Kopie: `ops/mongo/` |
| VPS | `~/DyzioBOT`, użytkownik `ubuntu`, SSH port 2222, `docker compose` | Bind mount `./assets` (uploady, lista modów w `assets/private/` - poza gitem) |
| Status | status.deezy.cc | |

## Wdrożenie (automatyczne)

- Push na `main` → GitHub Actions `.github/workflows/ci-deploy.yml`: typecheck + testy (tylko zmieniona część) → SSH na VPS z wymuszoną komendą `ops/deploy/deploy.sh` (ff-only pull, przebudowa zmienionych usług, kontrola kontenerów).
- **Push z Windows robi zadanie Harmonogramu „Deezy auto-push”** (`ops/dev/auto-push.ps1`, co minutę, tylko fast-forward `main`). Agent w Cowork robi commit lokalnie, nie pushuje sam (sandbox ma zablokowany push).
- Ręcznie na VPS robi się tylko rzeczy spoza repo: `.env`, `dashboard-nextjs/.env.local`, pliki w `assets/private/`.
- Sekrety: wyłącznie w `.env` / `.env.local` na VPS i w sekretach GitHub (`DEPLOY_*`). **Agent nie czyta `.env`.**

## Język bota (angielska wersja w toku)

- Język odpowiedzi = ustawienie serwera w dashboardzie (`GuildSettings.language`), odczyt `getGuildLanguage()` (`src/i18n/guildLanguage.ts`).
- Etap 0 (fundament) i etap 1 (wspólne komunikaty, angielskie nazwy komend i opcji, opisy z tłumaczeniem PL, przełącznik EN w dashboardzie) - **na produkcji**.
- Gry z polską treścią (`/wordle`, `/hangman`, `/fact`, `/8ball` + topki) na serwerach EN zablokowane opcją `languages: ['pl']`.
- Etap 2 (moduły admina) - **na produkcji**. Moderacja, Anti-Spam, logi, tickety, powitania, poziomy, giveaway, sugestie, urodziny, invite tracker, kanały tymczasowe, statystyki miesięczne i Server Wrapped korzystają z języka bota. Podglądy logów, ticketów, poziomów, sugestii, zaproszeń i kanałów tymczasowych w panelu używają tego samego ustawienia.
- Role za reakcje: podgląd i wiadomość na Discordzie korzystają z języka bota przy tworzeniu, edycji i ponownej wysyłce. Własne tytuły oraz opisy są wyświetlane bez tłumaczenia.

## Narzędzia właściciela - Deezy HQ (`deezy.cc/admin`)

Osobny panel tylko dla `OWNER_IDS` (link „Deezy HQ” w menu użytkownika). Każde API pod `/api/owner/*` sprawdza `requireBotOwner`.
- **Przegląd**: serwery, członkowie, wykres dołączeń/wyjść 30 dni (z `bot_guilds`), stan bota (ping, uptime z `botstatus.startedAt`), błędy 24 h, kopie, ostatnie wdrożenia (publiczne API GitHub, cache 5 min), top komend 7 dni (`command_usage_daily`, liczone w `CommandHandler`).
- **Serwery**: lista `bot_guilds` (filtr języka, sortowanie, czarna lista = bot od razu wychodzi). Stary adres `/<guild>/bot-servers` przekierowuje tutaj.
- **Skrzynka**: wątki `feedback_threads` z widżetu „Pomoc” (panel, zalogowani) i `/feedback` (bot). Odpowiedź z panelu = wpis w wątku + DM od bota przez REST. Nowe zgłoszenia i odpowiedzi użytkowników idą na #staff-chat serwera wsparcia. Limity: 5 nowych wątków na dobę, 10 odpowiedzi na godzinę.
- **Ogłoszenia**: wysyłka przez bota na #changelog / #announcements (kanały z whitelisty, `allowed_mentions` bez parsowania), podgląd jak na Discordzie, szablon changelogu.
- **Zdrowie**: błędy bota grupowane po odcisku (`bot_errors`, transport winstona `errorCollector`, zapis co 60 s), kopie (`botstatus.backup` z `backupMonitor`), usługi, wdrożenia.
- **Narzędzia**: linki do globalnych pul, czarna lista (`bot_blacklist`), przerwa techniczna (`bot_settings.maintenance`: baner w panelu + odpowiedź bota na komendy; właściciel przechodzi). Bot czyta to z cache 30 s, fail-open.

## Serwery szczególne

- **Deezy • Support** - serwer wsparcia (ID i kanały w `CLAUDE.md`). Treści PL nad EN, publikuje bot (`/say`, ma opcję obrazka).
- **GameZone** (`881293681783623680`) - serwer Dominika:
  - Minecraft: `/minecraft` (panel, start maszyny, whitelista z nadawaniem roli), `/minecraft-claude` (start „jako Claude”, tylko właściciel), `/mc-stats`, `/mc-top`.
  - Maszyna MC na Google Cloud, sterowana usługą `gamezone-control` (Cloud Run): `GET /status`, `POST /start`, `GET /stats`. Konfiguracja usługi jest poza tym repo (folder `serwer-gcp` u Dominika).
  - `/fortune` (wróżby) tylko tu; pula w kolekcji `fortunes`, moduł „Wróżby” w dashboardzie (tylko właściciel).
  - Lista modów pod tajnym linkiem `deezy.cc/gz/<token>` (token w `.env.local`, plik w `assets/private/`).
  - Na serwerze działa też osobny bot mostu czatu („GameZone MC”, mod SDLink) - nie jest częścią tego repo.

## Changelog i ogłoszenia

- Zmiany widoczne dla użytkowników dopisuj do `ops/changelog-pending.md`; zbiorczy wpis wysyłany na „koniec dnia” (zasady w `CLAUDE.md`).
