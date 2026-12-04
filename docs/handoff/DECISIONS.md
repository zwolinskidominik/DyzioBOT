# Ustalenia z Dominikiem

Najnowsze na górze. Nie usuwaj starych wpisów - jeśli coś się zmieniło, dopisz nowy z odnośnikiem.

| Data | Ustalenie | Powód / uwagi |
|---|---|---|
| 2026-11-30 | Discord previews and bot-generated defaults follow the server's bot language. Editor controls and hints follow the dashboard language. | Administrator-authored titles, descriptions, and role names are displayed verbatim. |
| 2026-12-04 | Deezy HQ (`/admin`) jako osobny panel właściciela; zgłoszenia przez widżet „Pomoc” (wymaga logowania) i `/feedback`, odpowiedzi jako DM od bota; premium odłożone | Wybór Dominika („wszystkie sekcje bez punktu 7”) |
| 2026-11-30 | Write commit messages, pull request titles and descriptions, and other GitHub updates in English | Dominik's preference for repository collaboration |
| 2026-11-29 | Kontekst między agentami (Claude, ChatGPT) przekazujemy przez `docs/handoff/`, nie przez historię czatów | Niezależność od limitów jednego dostawcy |
| 2026-11-28 | `/fortune` tylko na GameZone, tylko PL; pulą zarządza moduł „Wróżby” w dashboardzie, widoczny tylko dla właściciela bota | Wróżby są polskie i „prywatne” dla GameZone |
| 2026-11-27 | Statystyki MC (`/mc-stats`, `/mc-top`) z plików świata przez `GET /stats` w gamezone-control (maszyna wysyła `stats.json` do bucketu), nie przez RCON | Pełna historia, działa przy uśpionym serwerze |
| 2026-11-27 | Statystyki: tylko czas gry i śmierci | Wybór Dominika |
| 2026-11-24 | Lista modów pod tajnym linkiem (bez logowania), plik i token poza gitem | Repo publiczne; Dominik nie chce logowania |
| 2026-11-23 | Wszystko wdraża GitHub Actions (testy → SSH z wymuszoną komendą); push z Windows robi „Deezy auto-push” | Bez ręcznych komend na VPS |
| 2026-11-22 | Nazwy komend i opcji **angielskie wszędzie, bez wyjątków** (także GameZone); opisy z tłumaczeniem PL wg języka aplikacji użytkownika | Spójność; Discord nie pozwala na nazwy per serwer bez duplikatów |
| 2026-11-22 | Język odpowiedzi bota = ustawienie serwera w dashboardzie (wszystkie odpowiedzi, też ephemeral); nowe serwery z `preferredLocale` | Decyzja 1a |
| 2026-11-22 | Gry ze słowami po polsku ukryte na serwerach EN do czasu angielskich baz | Decyzja 3b |
| 2026-11-22 | Przypadkowo wrzucone do gita pliki runtime (`assets/thumbnails`, `*/uploads`) wyłączone z repo; historii nie czyszczono | Do decyzji przy przejściu repo na prywatne |
| 2026-11-18 | Whitelistą MC zarządzają tylko właściciel GameZone i osoby z uprawnieniem Administrator; dodanie nadaje rolę `MC_STARTER_ROLE_ID`, usunięcie ją zabiera | Gracze nie dodają się sami |
| 2026-11-18 | Licznik stanu MC: kanał głosowy w kategorii „⛏️ Minecraft”, zakładanej i zapamiętywanej przez bota; nazwy `🟢┃ᴏɴʟɪɴᴇ: X/20` itd. | Wybór Dominika |
| - | Ekonomia odłożona do czasu po angielskiej wersji bota | `CLAUDE.md` |
| - | Jeden zbiorczy changelog dziennie na serwer wsparcia (PL nad EN); wyjątki: bezpieczeństwo, poważne błędy, zmiany wymagające działania adminów | `CLAUDE.md` |
