# Modern web audit fixes

Objective: fix every finding of the 2026-12-28 audit. Branch `fix/modern-web-audit`. Delivery: no PR (solo owner); no commits until the owner approves.
Runner: `npx vitest run <file>`; closing checks `npm run lint:strict`, `npx tsc --noEmit`, `npx vitest run`, local production build plus browser checks.

## Specs

- **S1** Complaint form: a network failure on submit keeps the form and everything typed, and shows a message. The server may have saved the sheet before the connection dropped, so the message must not claim it was not registered.
- **S2** Login and every admin form, list and reorder hook: a rejected server action shows a visible error, restores optimistic state where there is any, and leaves the control usable. `CategoryForm` and `ComplaintStatusForm` keep their values instead of falling into the error boundary.
- **S3** `HorizontalScrollBar`: `pointercancel` cleans listeners and restores scroll snap; hit area of at least 24px with the same visual thickness; touch drag works; reduced motion respected.
- **S4** `BusinessHoursBadge`: server HTML never states "CERRADO" or "ABIERTO" before the real state is known; no layout shift.
- **S5** Image widths offered to R2 images match the stored variants 400/800/1600, and local images served by `/_next/image` keep working.
- **S6** Enforced CSP with the directives that need no nonce: `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`. The full policy stays Report-Only and gains a reporting endpoint. COOP `same-origin-allow-popups`. Pages stay static.
- **S7** Google Analytics loads only after explicit consent and never on `/libro-de-reclamaciones`. Privacy policy text is out of scope: it needs the owner.
- **S8** Admin accessibility: named inputs in price variants and "¿Qué incluye?", errors linked to their input, delete-photo button visible on touch and keyboard with a 24px target, IME-safe Enter in taxonomy inputs, colour input with visible focus.
- **S9** Catalogue: no gap between navbar and sticky filter bar on any width, with or without announcement; the filter sheet shows and announces the result count; option groups have an accessible name.
- **S10** Search: visible focus in the desktop field; no interactive element nested in an option; `aria-controls` only references an existing element.
- **S11** Section links respect reduced motion.
- **S12** `fetchPriority="high"` on the first catalogue card and the first product photo only.
- **S13** Changing the product size updates `?variante=` without a server request; back/forward and shared links keep working.
- **S14** Photo counter reaches 4.5:1 over a white photo.
- **S15** Promo banners sit under their own `h2`.
- **S16** Enter saves in site settings.
- **S17** No comments in `Carousel`, `CatalogSection`, `ProductPurchasePanel`; the five array copies use `toSorted()`.

## Tasks

- [x] **T1** S1, S2, S16: network failures. Route: delegated (parallel).
- [x] **T2** S3, S4, S10, S11, S15, S17 (Carousel, CatalogSection): shared chrome and landing. Route: delegated (parallel).
- [x] **T3** S9, S12, S13, S14, S17 (ProductPurchasePanel, buscar): catalogue and product. Route: delegated (parallel).
- [x] **T4** S5, S6, S7, S17 (repositories): platform and privacy. Route: delegated (parallel).
- [x] **T5** S8: admin form accessibility. Route: delegated (parallel).
- [x] **T6** Parent review: diffs against surfaces, full checks, build, browser checks.

## Log

- **L1** 2026-12-28, owner: "Quiero que resuelvas todo en paralelo con agentes. y tu solamente tienes que revusar que todo quede bien."
- 2026-12-28, review: five parallel writers, disjoint surfaces, no overlap found. Parent sent T1 back once for the colour and flower-type actions; that pass also fixed a failed usage lookup being treated as "0 uses", which allowed deletion.
- Checks: lint 0, tsc 0, vitest 92 files / 995 tests, production build 0. Chromium on the local build: S1-S7 and S9-S15 reproduced and pass; axe WCAG 0 violations on five public pages, filter sheet, drawer and desktop search; CLS 0; no overflow at 320px.
- BotID: `withBotId` overrides CSP with `frame-ancestors 'self'` on its own path (checked in routes-manifest.json).
- Not verified: admin UI in a browser (S2 admin, S8, S16; no session), live Google Analytics, BotID and header behaviour on Vercel, Safari, screen readers.
- 2026-12-28, owner: "si commit, merge, push y limpia las ramas". Commits 036659c..8760662; the owner chose to publish before the manual admin test.
- Pending owner: manual admin test, privacy policy.
