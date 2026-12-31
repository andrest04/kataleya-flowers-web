# Modern Web Guidance, second full pass

Objective: audit the whole site against the Modern Web Guidance catalogue and apply everything that fits. Branch `fix/modern-web-guidance-full`. Delivery: no PR (solo owner); no commits until the owner approves.
Runner: `npx vitest run <file>`; `PLAYWRIGHT_BASE_URL=http://localhost:3100 npx playwright test <spec>` over a local production build; closing checks lint strict, tsc, vitest, build.

## Specs

- **S1** Price filter "Restablecer" clears both limits and restores both inputs, also when an input was left empty.
- **S2** No ARIA id reference points to a missing element (drawer, category menu, complaint errors).
- **S3** Every focused control shows an outline in forced colors; pressed, checked and swatch states stay visible there.
- **S4** Reduced motion removes sliding, zooming and scaling from sheets, dialogs, tooltips, cards and the purchase bar; fades stay.
- **S5** All content sits in landmarks (announcement bar, WhatsApp float); search forms use `<search>`.
- **S6** Fields carry the right `name`, `autocomplete`, `enterkeyhint`, `spellcheck`, `autocapitalize`; hints come before their input; guardian name is marked required; passwords can be shown.
- **S7** The info button opens on touch.
- **S8** Carousels keep horizontal overscroll inside, never drop keyboard focus when an arrow disappears, and pinch zoom does not change the lightbox photo.
- **S9** Focused elements and in-page targets are not covered by sticky bars.
- **S10** Visible first images are not lazy. (The best-sellers tab already made no server request: test added, no code change.)
- **S11** Headers: enforced CSP reports, `base-uri 'none'`, CORP `same-origin` on documents and endpoints, no obsolete policy token; admin GET endpoints refuse cross-site requests.
- **S12** Font sizes in rem, `dvh` heights, long words wrap, announcement link is never cut off, browser UI uses the brand accent, 24px targets.
- **S13** Links that open a new tab say so; `mailto:` does not open one.
- **S14** `phase1-verify` matches the enforced CSP.

## Tasks

- [x] **T1** S1-S14, inline. One pass over shared files, no independent units.
- [x] **T2** Independent verification of S11 (security headers and endpoint guard).

## Log

- **L1** 2026-12-29, owner: "quiero que hagas una auditoria completa a la pagina web y aplica al 100% /modern-web-guidance"
- 2026-12-29, baseline: `legacy-scan` 0 findings (covers ~20% of the catalogue); lint, tsc, vitest 995 green; build green. Browser audit on 10 routes at 320 and 1280px reproduced S1-S5, S10.
- 2026-12-29, RED: 8 of 9 new Playwright tests failed on the original build; `phase1-verify` CSP assertion was already failing since the previous audit.
- Verifier (T2): S11 and S14 pass. It found that naming the login inputs let a pre-hydration submit send the password in the URL; fixed with `method="post"` on the three access forms plus a no-JavaScript test (seen failing first).
- After: axe (WCAG 2.2 AA + best practice) 0 violations on 10 routes at 320 and 1280px; no overflow at 320px; CLS 0 (0.03 on the 404).
- Known failing before and after, same tests on the original code: 9 stale specs (catalog-filters 3, buscar 2, category-page 3, contact-section 1). Two `phase1-verify` smoke tests fail only under `next start`, because the Vercel analytics scripts do not exist locally.
- Not applied, with reason: nonce CSP and Trusted Types (would force dynamic rendering, see AGENTS.md); native `<dialog>`/popover (AGENTS.md mandates Radix, which already covers focus, Esc and scroll lock); `Clear-Site-Data` on logout (session cookie is already cleared and nothing private is stored client-side); dark mode (fixed palette); passkeys and view transitions (new features).
- Pending owner: app icons at 192/512px; privacy policy; manual admin test (no session here).
- Risk: item 2 (security headers and endpoint guard), independently verified.
- **L2** 2026-12-29, owner, asked whether to add `text-scale` in `app/layout.tsx`: "Si"
- `text-scale` added. Testing at 200% root size found real breakage, now fixed: long buttons and contact data overflowed the home by 177px, the logo pushed the search link off screen, and the hero text slid under the header. Tests cover five routes at 390px.
- **L3** 2026-12-30, owner, asked to approve the commit and the merge to `main`: "si dake"
- Commits: c24a94e security, 49c341f shared UI, 41af370 auth, d6e0c33 admin, 88dfab7 catalogue, 2eeb121 public site and text size. tsc and vitest (1003) pass on the committed tree.
