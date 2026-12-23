# Migrate Appwrite to Neon and Cloudflare R2

**Objective:** run the site without weekly Appwrite Console visits, losing no data or photos.

**Why:** Appwrite Education ended. The Free plan blocks image transformations (`/preview` returns 403) and pauses projects without Console activity for 7 days.

**Constraints:** copy first, verify, then switch. Nothing is deleted from Appwrite without owner approval. The owner approves every step that touches production. Backups hold personal data from complaints and never enter the repository.

**Route:** T1 and T2 inline (small, understood). T3 to T5 delegated per the writer trigger.

**Delivery strategy:** direct merges to main, no pull requests (owner works alone).

## Tasks

- [x] T1 Full verified backup outside the repository (`scripts/backup-appwrite.mjs`). Run by the owner on 2026-12-22: 16 tables, 214 rows, 64 photos, 2 users; hashes rechecked independently.
- [x] T2 Serve original photos so the live site shows images again. Published on 2026-12-22 (merge ece6da6). Commit e3f61f8.
- [x] T3 Photos to R2 at `img.kataleyaflowers.com`, with three WebP sizes and compression on upload. Code ready (efd5f1c, 5b9ff8e, 2194775); all 64 photos (256 files) copied and public on 2026-12-22. Live since 2026-12-22 (merge 8e3d0fa).
- [x] T4 Create the Neon schema and copy rows with the same IDs and timestamps. `rate_limits` starts empty. 209 rows imported into the main branch from the 2026-12-22 backup and compared row by row.
- [x] T5 Neon and R2 adapters behind `DocumentStore`, `AuthProvider` and `ImageStorageProvider`. Images, data, login (`better-auth`, closed sign-up) and the Administrators screen done; selected only with `DATA_PROVIDER=neon`.
- [x] T6 Rehearsal: owner tested locally on the `rehearsal` branch; the Vercel preview exposed a 411 on R2 uploads (Next.js streams Request bodies), fixed in adcb695.
- [x] T7 Cutover on 2026-12-22 (merge 8e3d0fa). 47 pages and 187 photo URLs return 200 live, with no Appwrite photo left. The owner still has to confirm the live panel.
- [x] T9 Remove Appwrite from the code at the owner's request (2026-12-22). Neon and R2 are the only backends; `DATA_PROVIDER` is no longer read. The fallback testimonials also pointed at Appwrite photos and now use R2.
- [ ] T8 Automate a weekly encrypted backup of Neon and R2, then evaluate Vercel Pro. Code ready and rehearsed: a run through `next start` on `rehearsal` stored 211 rows and 256 photo files (15.8 MB) in 16 s on a local fake bucket, 3 s when nothing changed; it was restored into a temporary Neon branch and compared equal. Pending: recovery key, Vercel variables, publishing, first real run and restore check. Update `vitest` (dev-only advisories).

## Acceptance

- Same row count and content per table; all 64 photos present and rendering.
- Complaints keep their correlativo and the sequence continues.

## Checks

`npx vitest run`, `npx tsc --noEmit`, `npm run lint:strict`.

T2 evidence: `StoredImage.test.ts` failed before the change and passes after it; 946 unit tests, type-check and strict lint pass. All 47 photos referenced by the live home and catalog return 200 from their original URL.

T3 code evidence: new tests failed before the change and pass after it; 1025 unit tests, type-check, strict lint and `next build` pass. The dry run of `scripts/photos-to-r2.mjs` checked all 64 photos: 8.50 MB of originals become 1.68 MB (400), 4.01 MB (800), 5.03 MB (1600) and 4.95 MB (link previews). `--apply` was exercised only against a local fake R2, never the real bucket.

T4 evidence: 209 rows in 15 tables imported on `rehearsal` and compared row by row; 11 integration tests pass there (40 concurrent increments without repeats, rollback, conflicts, foreign keys). A production build on that data served 35/35 products, 6/6 categories and 187 photo URLs from R2, with no Appwrite photo left. 1054 unit tests, type-check, strict lint and `next build` pass.

T5 login evidence: 14 integration tests on `rehearsal` (closed sign-up, single-use and expired links, session revocation, concurrent invitations and removals) and a real browser run with a fake mail server: invitation, password, login, recovery, access removal, product create, edit and delete, and one complaint. Test rows were deleted and the complaints counter restored. 1077 unit tests, type-check, strict lint and `next build` pass.

T9 evidence: with every Appwrite variable empty, 949 unit tests, type-check, strict lint, `next build` and 25 integration tests on `rehearsal` pass. A production build on `rehearsal` served the public pages and an authenticated browser run created, edited and deleted a product and edited a category; test rows were removed.

## Decisions

- Auth tables live in `public` with the `auth_` prefix: a separate schema needs `kysely` as a direct dependency, and Neon's pooler does not accept `search_path` at startup.
- Removing access deletes the account, so the same person can be invited again.

- Foreign keys are enabled: the backup has no orphans and every write creates parents first. Product relations and color or flower assignments cascade; a category in use cannot be deleted.
- A hidden `sequence` column keeps the Appwrite insertion order, which breaks ties when products share `display_order`.
- `DATA_PROVIDER` chose the backend until T9; it is now ignored.

## Open questions

- None. The site stays on Vercel Hobby until the migration ends; then the owner evaluates Pro.

## Next step

The owner creates the live password, checks the panel and invites the other administrator. Then T8. Rollback to Appwrite is no longer available after T9. Until automated backups exist, recovery uses the local copy of 2026-12-22 with `scripts/photos-to-r2.mjs` and `scripts/import-to-neon.mjs`, which loses later edits.

## Paused on 2026-12-22

The weekly backup (T8) is saved as work in progress on `feat/migrate-neon-r2`: written but not reviewed, not run end to end, not restored, not merged and not active in Vercel. Any text above that describes it as working is not verified yet. Resume with the end-to-end run against `rehearsal` and the restore check.
