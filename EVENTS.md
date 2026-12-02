# Belanjawan 2027 event landing pages

KL: `kl.html`; Kampar: `kampar.html`; Papar: `papar.html`.
The original `landing.html` is an event chooser with no counter.

Each event landing page counts its own page visits (not unique people):
`/counters/kl_visitors`, `/counters/kampar_visitors`, `/counters/papar_visitors`.
Each page shows only its visitor total. Game totals stay on the existing game pages.

All event pages link to the same existing games and Tekan & Jawab activity.
There are no event parameters, per-location game copies, or changes to game logic or game counters.
The existing game Menu Utama links still lead to `landing.html`.
Historical shared game totals are preserved.

`event-counters.js` is used only by the event landing pages.
Published Firebase rules are recorded in `database.rules.json`.
Only supported counter names may be written; writes must increase by exactly one and cannot delete data.

Validation: `node --test tests/event-counters.test.cjs`.
