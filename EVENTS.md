# Belanjawan 2027 event counters

Event landing pages: `kl.html`, `kampar.html`, `papar.html`.
`landing.html` chooses an event and does not increment a visitor or game counter.
Each event landing page records one visit per page load (not unique people).
Game links carry `?event=kl`, `?event=kampar`, or `?event=papar`.
Game footers display the selected event and return to its landing page.

Counters use Firebase Realtime Database at the existing `/counters` path:
`kl_visitors`, `kl_cari_kenali`, etc., with the same five keys for Kampar and Papar.
Missing event counters display zero; the first counted action creates the counter at one.
Legacy URLs without a supported event continue to use existing global counters; historical totals are preserved.
Only visitor totals are shown on event landing pages. Play totals appear inside their own activities.
Cari & Kenali, Cari Perbezaan and Teka Cari Kata count successfully started rounds.
Tekan & Jawab counts when a question is selected with the red button, preserving its existing activity semantics.
Reloading a game, opening setup/help, and returning to the menu do not count as played rounds.

`event-counters.js` is copied identically to all four game repositories.
Load it before game logic; call `BudgetEvents.decorate()` after dynamically adding footer links.
The published Firebase rules are recorded in `database.rules.json`.
Only whitelisted counters may be written; writes must increase by exactly one and cannot delete a counter.
No existing totals were reassigned to a location.

Validation: `node --test tests/event-counters.test.cjs` (counter routing and mocked game integration).
