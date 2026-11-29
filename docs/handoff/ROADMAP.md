# Roadmapa - do wypuszczenia bota szerzej

Kolejność = priorytet. Odhaczaj `[x]` i dopisuj datę.

## Blokuje wypuszczenie

- [ ] **Angielska wersja - etap 2: moduły admina.** Po kolei, każdy moduł osobny commit: moderacja i logi (razem z podglądami w `dashboard-nextjs/.../logs/page.tsx`), tickety, powitania, poziomy (karta rangi), giveaway, sugestie, urodziny, invite tracker, kanały tymczasowe, statystyki miesięczne, Wrapped. Słowniki w `src/i18n/messages/*.ts` + wpis w `src/i18n/catalogs.ts`.
- [ ] **Weryfikacja bota u Discorda** (obowiązkowa od 100 serwerów, wniosek od 75) + wnioski o intenty Server Members i Message Content z uzasadnieniem.
- [ ] **Prywatność repo** - decyzja: repo prywatne albo wyczyszczenie historii z uploadów użytkowników.

## Przed, ale nie blokuje

- [ ] Angielska wersja - etap 3: angielskie bazy Wordle / wisielca / ciekawostek / 8ball / QOTD, odblokowanie gier na serwerach EN.
- [ ] Angielska wersja - etap 4: domyślne szablony (np. powitania), format dat i liczb, ogłoszenie, FAQ.
- [ ] Serwer wsparcia: regulamin, FAQ i panel ticketów pod angielską wersję i nowe nazwy komend.
- [ ] Przejście ścieżki nowego admina na czystym serwerze testowym (zaproszenie, uprawnienia, pierwsze kroki, `/help`).
- [ ] Wpisy na listach botów (top.gg itp.) po angielsku.

## Później

- [ ] Adres do korespondencji w `dashboard-nextjs/src/lib/legal.ts` - najpóźniej przed wersją płatną.
- [ ] System ekonomii - fazy w `CLAUDE.md` / `docs/ECONOMY_PLAN.md`.
- [ ] Sharding (~2500 serwerów).

## Zrobione (ostatnie)

- [x] 2026-11-28 Moduł „Wróżby” w dashboardzie, `/fortune` na GameZone
- [x] 2026-11-27 `/mc-stats`, `/mc-top` (kod gotowy; dane czekają na uprawnienie maszyny - patrz `CURRENT_TASK.md`)
- [x] 2026-11-24 Lista modów pod tajnym linkiem
- [x] 2026-11-23 CI/CD przez GitHub Actions + auto-push
- [x] 2026-11-22 Angielska wersja - etapy 0 i 1
