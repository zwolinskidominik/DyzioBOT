# Bieżące zadanie

**Stan na 2026-11-29.** Aktualizuj na koniec każdej sesji.

## Otwarte sprawy (od najpilniejszej)

1. **`/mc-stats` na GameZone - zwykli członkowie dostają „Brakujące uprawnienia”.**
   - Komunikat wysyła Discord, nie bot (tekstu nie ma w `src/`). W kodzie komenda nie wymaga ról.
   - Dominik dodał w Integracje → Dyzio → `/mc-stats` nadpisanie dla roli „Bąbelek” - nadal nie działa.
   - **Następny krok:** po ponownej próbie zwykłego członka sprawdzić logi na VPS:
     `docker compose logs --since=15m bot | grep -iE "mc-stats|mc-top|Missing|50013|uprawnie|error" | tail -30`
     - puste logi → blokada po stronie Discorda (domyślne uprawnienia aplikacji na górze strony Integracje, nadpisania kanałów, „Używanie poleceń aplikacji” na kanale);
     - „Missing Permissions” → bot nie może odpowiedzieć na tym kanale (uprawnienia roli bota na kanale).
   - Sprawdzić też, czy `/fortune` i `/minecraft` działają temu samemu użytkownikowi na tym samym kanale.
2. **Statystyki MC bez danych** - maszyna potrzebuje uprawnienia zapisu do Cloud Storage. Komenda dla Dominika w Cloud Shell (tylko przy wyłączonym serwerze) jest w historii czatu Claude z 2026-11-28; robi `gcloud compute instances set-service-account … --scopes=…devstorage.read_write,…`. Po zmianie i najbliższym starcie serwera sprawdzić `/mc-stats` i `/mc-top` na żywo.
3. **Pusta wróżba** w kolekcji `fortunes` (dokument bez `content`) - Dominik ma ją usunąć koszem w module „Wróżby” (pierwszy wiersz listy).
4. **Changelog** - `ops/changelog-pending.md` czeka na „koniec dnia”.
5. **Ogłoszenie andrzejkowe o `/fortune` na GameZone** - treść przygotowana w czacie, czeka na decyzję Dominika (kanał OGŁOSZENIA).

## Następne większe zadanie

Angielska wersja - etap 2 (patrz `ROADMAP.md`), zaczynając od moderacji i logów.

---

## Dziennik przekazań

### 2026-11-29 - Claude Cowork
- Zrobione: system handoff (`docs/handoff/`), wpięty w `AGENTS.md` i `CLAUDE.md`.
- Ostatnie dni: moduł Wróżby, `/fortune` na GameZone, `/mc-stats` + `/mc-top`, lista modów `/gz/<token>`, drobne poprawki panelu Moderacji, angielska wersja etap 0-1, CI/CD.
- Niesprawdzone: `/mc-stats` i `/mc-top` z prawdziwymi danymi; przyczyna „Brakujące uprawnienia”.
- Następny krok: logi z VPS po próbie `/mc-stats` przez zwykłego członka (punkt 1).
