# Agent Handoff - jak przekazujemy pracę między agentami

Nad Deezy pracują na zmianę różni agenci AI (Claude Cowork, ChatGPT/Codex, Copilot). Historia czatów
nie przechodzi między nimi, więc **wspólną pamięcią jest ten folder**. Każdy agent zaczyna od jego
przeczytania i kończy jego aktualizacją. Dzięki temu zmiana agenta (np. po wyczerpaniu limitu) nie
gubi kontekstu.

> Repo jest **publiczne**. W tych plikach nigdy: tokeny, hasła, klucze, sekretne linki (np. token
> `/gz/…`), zawartość `.env`, prywatne dane użytkowników. Tylko nazwy zmiennych i opisy.

## Pliki

| Plik | Co zawiera | Kto i kiedy zmienia |
|---|---|---|
| `PROJECT_CONTEXT.md` | Aktualny stan projektu: co działa, gdzie, jak się wdraża | Gdy zmienia się stan (nowa funkcja na produkcji, nowa infrastruktura) |
| `DECISIONS.md` | Ustalenia z Dominikiem z datą i powodem | Zawsze po nowej decyzji (dopisuj na górze, nie usuwaj starych) |
| `ROADMAP.md` | Co zostało do zrobienia, w kolejności | Gdy coś zostanie zrobione albo dojdzie nowe zadanie |
| `CURRENT_TASK.md` | Bieżące zadanie, jego stan, następny krok i dziennik przekazań | **Na koniec każdej sesji** |

Twarde zasady kodu i bezpieczeństwa są w `CLAUDE.md` (sekcja 0, wzorce, zakazy) i `AGENTS.md`.
Ten folder ich nie powtarza - opisuje stan i ustalenia.

## Na start sesji (każdy agent)

1. Przeczytaj `CLAUDE.md`, potem ten folder: `CURRENT_TASK.md` → `DECISIONS.md` → `PROJECT_CONTEXT.md`.
2. `git pull` / sprawdź `git log -10 --oneline` - czy od ostatniego wpisu w dzienniku nie doszły commity.
3. Jeśli zadanie z `CURRENT_TASK.md` nie pasuje do tego, o co prosi Dominik - zapytaj, zanim zaczniesz.

## Na koniec sesji (każdy agent)

1. Zaktualizuj `CURRENT_TASK.md`: stan, co zrobione, co niesprawdzone, **jeden konkretny następny krok**.
2. Dopisz wpis do dziennika przekazań na dole `CURRENT_TASK.md` (data, agent, 2-4 punkty).
3. Nowe ustalenia → `DECISIONS.md`. Zmiana stanu produkcji → `PROJECT_CONTEXT.md`. Zrobione punkty → `ROADMAP.md`.
4. Commit tych zmian razem z kodem (`chore:` gdy tylko dokumentacja), po angielsku.

## Format wpisu w dzienniku

```
### 2026-11-29 - Claude Cowork
- Zrobione: …
- Niesprawdzone: …
- Następny krok: …
```
