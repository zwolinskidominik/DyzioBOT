# Changelog - zmiany czekające na zbiorczy wpis

Plik roboczy (patrz CLAUDE.md, „Changelog na serwer wsparcia”). Po każdym wdrożeniu dopisz tu zmiany
widoczne dla użytkowników. Na koniec dnia złóż z nich jeden wpis na `#changelog` i wyczyść listę.

Ostatni wysłany wpis: 22.11.2026 (zmiany z 31.10 i 21.11).

## Wdrożone 22.11.2026 (do zbiorczego wpisu; ogłoszenie o angielskiej wersji wysłane na #announcements 23.11)

- Komendy mają angielskie nazwy na wszystkich serwerach: `/wisielec` → `/hangman`, `/wisielec-top` → `/hangman-top`, `/pogoda` → `/weather`, `/ciekawostka` → `/fact`, `/dowcip` → `/joke`, `/kamien-papier-nozyce` → `/rock-paper-scissors`, `/kalendarz-adwentowy` → `/advent-calendar`. Opcje komend też po angielsku (np. `/weather now city:`). Opisy komend są po polsku dla osób z Discordem po polsku. / Commands now have English names in every server (list above); options are in English too. Command descriptions follow your Discord language.
- Nowa opcja w panelu: język bota na serwerze (Ustawienia → Język: Polski/English). Po angielsku są już m.in. komunikaty o uprawnieniach, cooldownie i wyłączonych komendach oraz `/help`; reszta modułów jest w trakcie tłumaczenia. / New dashboard setting: the bot language per server (Settings → Language). Permission, cooldown and disabled-command messages and `/help` are already in English; other modules are being translated.
- Na serwerach z językiem angielskim gry ze słowami po polsku (`/wordle`, `/hangman`, `/fact`, `/8ball` i rankingi) są na razie niedostępne. / On English servers the Polish word games are unavailable for now.
- Wyłączenia komend ustawione w panelu przeniesione automatycznie na nowe nazwy. / Disabled commands in the dashboard were moved to the new names automatically.
- `/say` ma opcjonalny obrazek (PNG, JPG, GIF, WEBP do 8 MB), w trybie embed wyświetlany w środku embeda. / `/say` has an optional image (PNG, JPG, GIF, WEBP up to 8 MB), shown inside the embed in embed mode.

## Wdrożone 26.11.2026 (do zbiorczego wpisu)

- Panel → Moderacja: historia kar pokazuje domyślnie 15 pozycji na stronę (do wyboru 15, 30, 50), a kroki drabinki kar mają nową ramkę w kolorze kary. / Dashboard → Moderation: the punishment history shows 15 entries per page by default (15, 30 or 50), and warn ladder steps have a new frame in the punishment color.

## Deployed 30.11.2026

- Na serwerach z językiem English Deezy wysyła po angielsku odpowiedzi moderacji, powiadomienia o karach, wpisy Anti-Spam i logi zdarzeń. Podgląd logów w panelu korzysta z języka ustawionego dla bota. / On servers with English selected, Deezy sends moderation replies, punishment notifications, Anti-Spam entries, and event logs in English. The dashboard log preview follows the bot language.
- Na serwerach z językiem English Deezy obsługuje po angielsku tickety i ich transkrypcje, powitania i pożegnania, poziomy i `/xp`, giveaway, sugestie, urodziny, zaproszenia, kanały tymczasowe, statystyki miesięczne oraz Server Wrapped. Podglądy tych modułów w panelu, tam gdzie są dostępne, korzystają z języka bota. / On servers with English selected, Deezy now supports English tickets and transcripts, greetings and farewells, levels and `/xp`, giveaways, suggestions, birthdays, invite tracking, temporary channels, monthly stats, and Server Wrapped. Dashboard previews use the bot language where available.
- Podgląd i wiadomości paneli ról za reakcje używają ustawionego języka bota. Własne tytuły i opisy zachowują wpisaną treść. / Reaction role previews and messages use the server's bot language. Custom titles and descriptions keep their original wording.
- Podgląd Giveaway korzysta z języka bota. Brak możliwości sprawdzenia kanału Twitch przestał blokować jego dodanie jako nieistniejącego. / The Giveaway preview follows the bot language. If Twitch validation is unavailable, you can still add the channel.
- Panel uzupełnia brakujące avatary zapisanych kanałów Twitch, również offline. / The dashboard fills in missing profile pictures for saved Twitch channels, including offline channels.

## Czeka na wdrożenie (Deezy HQ, 04.12.2026)

- Nowa komenda `/feedback`: zgłoś błąd, propozycję, pytanie, nadużycie albo sprawę danych osobowych prosto do zespołu Deezy. Odpowiedź przychodzi w prywatnej wiadomości od bota. / New `/feedback` command: report a bug, suggestion, question, abuse or a personal data request straight to the Deezy team. The reply comes as a direct message from the bot.
- Panel deezy.cc: przycisk „Pomoc” w prawym dolnym rogu (po zalogowaniu). Możesz napisać do zespołu i zobaczyć odpowiedzi w jednym miejscu. / deezy.cc dashboard: a "Help" button in the bottom-right corner (when logged in) to message the team and see replies in one place.
