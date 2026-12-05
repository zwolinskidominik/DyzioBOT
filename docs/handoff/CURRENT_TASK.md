# Bieżące zadanie

**Stan na 2026-11-30.** Aktualizuj na koniec każdej sesji.

## Otwarte sprawy (od najpilniejszej)

1. **`/mc-stats` na GameZone - zwykli członkowie dostają „Brakujące uprawnienia”.**
   - Kod rejestruje komendę tylko dla GameZone i nie wymaga uprawnień roli użytkownika.
   - Zrzut ustawień `/mc-stats` pokazuje zgodę dla roli „Bąbelek” i brak nadpisań kanałów dla tej komendy. Efektywne uprawnienia kanału w Discordzie pozostają do sprawdzenia.
   - W dostarczonych logach bota widać wyłącznie osobny błąd cyklicznych liczników kanałów. Poprawka z `a6f928d` pomija konfigurację liczników bez pola `channels` i została wdrożona na VPS.
   - **Następny krok:** porównać `/minecraft` z `/mc-stats` z konta tej samej osoby z rolą „Bąbelek” na tym samym kanale, żeby ustalić, czy blokada dotyczy całej integracji, czy pojedynczej komendy.
2. **Statystyki MC bez danych** - maszyna potrzebuje uprawnienia zapisu do Cloud Storage. Komenda dla Dominika w Cloud Shell (tylko przy wyłączonym serwerze) jest w historii czatu Claude z 2026-11-28; robi `gcloud compute instances set-service-account … --scopes=…devstorage.read_write,…`. Po zmianie i najbliższym starcie serwera sprawdzić `/mc-stats` i `/mc-top` na żywo.
3. **Pusta wróżba** w kolekcji `fortunes` (dokument bez `content`) - Dominik ma ją usunąć koszem w module „Wróżby” (pierwszy wiersz listy).
4. **Changelog** - `ops/changelog-pending.md` czeka na „koniec dnia”.
5. **Ogłoszenie andrzejkowe o `/fortune` na GameZone** - treść przygotowana w czacie, czeka na decyzję Dominika (kanał OGŁOSZENIA).

## Następne większe zadanie

Angielska wersja - etap 2 jest na produkcji. Następny krok dla tego etapu: sprawdzić działanie `/xp` z konta moderatora na serwerze testowym z językiem English.

---

## Dziennik przekazań

### 2026-12-05 - Claude Cowork (powiadomienia)
- Zrobione: dzwonek obok nicku w górnym pasku panelu (`NotificationBell`, `GET /api/notifications`, odświeżanie co 60 s przy widocznej karcie): użytkownik widzi nowe odpowiedzi zespołu (klik otwiera widżet Pomoc), właściciel dodatkowo nieprzeczytane zgłoszenia w Skrzynce. Nowe zgłoszenie (widżet i `/feedback`) oraz odpowiedź użytkownika w wątku idą teraz także jako DM od bota do `OWNER_IDS`, obok #staff-chat.
- Sprawdzone: typecheck bota i panelu, testy `/feedback` i vitest panelu (220).

### 2026-12-05 - Claude Cowork (menu Deezy HQ)
- Zrobione: boczne menu Deezy HQ w tym samym stylu co panel serwera (`AdminSidebar`: logo + plakietka HQ, przycisk powrotu w miejscu wyboru serwera, zwijane grupy, licznik nieprzeczytanych przy Skrzynce z `GET /api/owner/inbox/unread`).
- Sprawdzone: typecheck i vitest panelu (217). Wygląd na produkcji do sprawdzenia po wdrożeniu.

### 2026-12-04 - Claude Cowork (Deezy HQ)
- Zrobione: panel właściciela `deezy.cc/admin` z sekcjami Przegląd, Serwery, Skrzynka, Ogłoszenia, Zdrowie, Narzędzia (bez premium). Bot: `/feedback`, czarna lista i przerwa techniczna w `CommandHandler`, licznik użycia komend, zbieranie błędów do `bot_errors`, `startedAt` i stan kopii w `botstatus`, wyjście z serwera z czarnej listy przy `guildCreate`. Panel: widżet „Pomoc”, baner przerwy, API `/api/owner/*`, `/api/feedback`, `/api/maintenance`.
- Sprawdzone w sandboksie: typecheck bota (src + tests) i panelu, nowe testy bota (botControlService, errorCollector, feedbackService, `/feedback`, CommandHandler + HQ) i cały vitest panelu (217).
- Sprawdzone na produkcji (`7016a50`, CI zielone): Przegląd, Zdrowie, Narzędzia i widżet „Pomoc” renderują się z prawdziwymi danymi. Poprawka: status Redisa w „Zdrowiu” liczony prawdziwym PING (klient łączy się leniwie).
- Niesprawdzone: `/feedback` na Discordzie, wysłanie zgłoszenia z widżetu i odpowiedź DM (celowo bez testowego wpisu na #staff-chat), wysyłka ogłoszenia, czarna lista i przerwa w praktyce.
- Następny krok: Dominik wysyła jedno testowe zgłoszenie (widżet albo `/feedback`), odpowiada z Deezy HQ → Skrzynka i sprawdza DM.

### 2026-12-04 - Claude Cowork (synchronizacja + lista serwerów bota)
- Zrobione: lokalny `C:\Dyzio\Deezy` wyrównany do `origin/main` (`6e144c9`). 128 z 132 lokalnych zmian było identycznych z GitHubem; 4 nowsze pliki dokumentacji (handoff + changelog) zapisane jako osobny commit. Kopia stanu sprzed wyrównania: gałąź lokalna `backup/pre-sync-2026-12-04`.
- Zrobione: moduł „Serwery bota” (dashboard → SYSTEM, tylko właściciel) + zapis listy serwerów przez bota do `bot_guilds` z pamięci gateway (start, guildCreate, guildDelete, co godzinę `:07`), zero zapytań REST do Discorda. API: `GET /api/owner/bot-guilds`.
- Sprawdzone: typecheck bota i dashboardu, nowe testy (`botGuildService`, `bot-guilds` API), cały vitest dashboardu (204).
- Uwaga dla publikacji oczyszczonej historii: na `main` doszły 2 commity ponad `6e144c9` - przy przepisywaniu historii trzeba je uwzględnić (treść plików z bundla dalej się zgadza dla pozostałych ścieżek).
- Następny krok: po wdrożeniu otworzyć deezy.cc → SYSTEM → Serwery bota i sprawdzić listę.

### 2026-12-01 - Codex (przepisanie historii)
- Przygotowano bundle z 13 publicznymi gałęziami i 374 commitami. Z osiągalnej historii usunięto 34 obiekty plików roboczych z trzech katalogów. Drzewo plików na `main` jest identyczne.
- Bundle i mapa referencji są w `node_modules/.cache/deezy-history-6e144c9-complete/`. Git zweryfikował integralność i kompletność pakietu.
- Publikacja i przełączenie VPS pozostają otwarte. Bezpośredni Git do GitHuba nie działał w tej sesji, a SSH na VPS zostało zablokowane. Następny krok: skoordynować publikację i przełączenie automatycznego wdrożenia ze środowiska z autoryzowanym dostępem do Git i SSH.

### 2026-12-01 - Codex (audyt historii repo)
- Audyt wykazał 133 historyczne ścieżki z uploadami i miniaturami. Aktualne `main` jest bez tych plików od `f204215`, a jedna starsza publiczna gałąź nadal ma 101 z nich.
- GitHub raportuje 0 forków. Sprawdzono gałęzie i zmiany w głowach PR. Katalogi danych roboczych są już w `.gitignore`.
- Następny krok: uzgodnić usunięcie plików z historii publicznych gałęzi i skoordynować aktualizację klonów oraz VPS. Audyt był odczytowy.

### 2026-11-30 - Codex (Twitch avatars)
- Completed: PR #8 retrieves and caches missing Twitch profile images for saved streamers, including offline channels. Compose supplies the bot's Twitch credentials to the dashboard as a fallback.
- Verified: bot and dashboard CI passed. Production run `46528637442` deployed `6e144c9` and confirmed both services were running.
- Next step: verify the avatar list in an authenticated dashboard using the production Twitch configuration.

### 2026-11-30 - Codex (Giveaway and Twitch)
- Completed: PR #7 localizes the giveaway preview and preserves the Twitch validation fallback when credentials are missing or Twitch is unavailable.
- Verified: 197 dashboard tests passed. GitHub Actions run `46498595610` deployed `0c73d1b` and confirmed the dashboard was running.
- Next step: check the production Twitch form with a known login and confirm the validation configuration.

### 2026-11-30 - Codex (reaction roles)
- Completed: PR #5 uses the guild bot language for reaction role previews and Discord embeds. Custom text is kept verbatim, and clearing a title restores the default.
- Verified: 192 dashboard tests passed. GitHub Actions run `46495439813` deployed `53543c5` and confirmed the dashboard was running.
- Next step: spot-check the reaction role preview in an authenticated dashboard with Polish UI and English bot copy.

### 2026-11-30 - Codex
- Completed: PR #2 passed after isolating the guild language lookup in the unit test and was deployed to production.
- Completed: PR #3 passed 2,146 bot tests and 187 dashboard tests and was deployed as `803aa19`. Run `46468533717` confirmed both containers were running.
- Unverified: live Discord interactions in English.
- Next step: smoke-test `/xp` as a moderator on an English test server.

### 2026-11-29 - Codex
- Zrobione: dopasowano log `reading 'users'` do liczników kanałów, dodano poprawkę z testem regresji i scalono PR #1. GitHub Actions potwierdził testy, wdrożenie `a6f928d` i działający kontener bota.
- Niesprawdzone: efektywne uprawnienia komendy na Discordzie i logi następnego cyklu liczników po wdrożeniu.
- Następny krok: porównać `/minecraft` i `/mc-stats` z konta zwykłego członka na tym samym kanale.

### 2026-11-29 - Claude Cowork
- Zrobione: system handoff (`docs/handoff/`), wpięty w `AGENTS.md` i `CLAUDE.md`.
- Ostatnie dni: moduł Wróżby, `/fortune` na GameZone, `/mc-stats` + `/mc-top`, lista modów `/gz/<token>`, drobne poprawki panelu Moderacji, angielska wersja etap 0-1, CI/CD.
- Niesprawdzone: `/mc-stats` i `/mc-top` z prawdziwymi danymi; przyczyna „Brakujące uprawnienia”.
- Następny krok: logi z VPS po próbie `/mc-stats` przez zwykłego członka (punkt 1).
