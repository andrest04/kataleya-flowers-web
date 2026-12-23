# Migrate Appwrite to Neon and Cloudflare R2

**Objective:** run the site without weekly Appwrite Console visits, losing no data or photos.

**Why:** Appwrite Education ended. The Free plan blocks image transformations (`/preview` returns 403) and pauses projects without Console activity for 7 days.

**Constraints:** copy first, verify, then switch. Nothing is deleted from Appwrite without owner approval. The owner approves every step that touches production. Backups hold personal data from complaints and never enter the repository.

**Route:** T1 and T2 inline (small, understood). T3 to T5 delegated per the writer trigger.

**Delivery strategy:** direct merges to main, no pull requests (owner works alone).

## Tasks

- [x] T1 Full verified backup outside the repository (`scripts/backup-appwrite.mjs`). Run by the owner on 2026-12-22: 16 tables, 214 rows, 64 photos, 2 users; hashes rechecked independently.
- [x] T2 Serve original photos so the live site shows images again. Published on 2026-12-22 (merge ece6da6). Commit e3f61f8.
- [ ] T3 Photos to R2 at `img.kataleyaflowers.com`, with three WebP sizes and compression on upload. Code ready (efd5f1c, 5b9ff8e, 2194775); all 64 photos (256 files) copied and public on 2026-12-22. Not merged: the live site still uses Appwrite photos.
- [ ] T4 Create the Neon schema and copy rows with the same IDs and timestamps. `rate_limits` starts empty. Migration and import rehearsed on the Neon branch `rehearsal`; the main branch is still empty.
- [ ] T5 Neon and R2 adapters behind `DocumentStore`, `AuthProvider` and `ImageStorageProvider`. Images and data done; login (`better-auth`, closed sign-up) and the Administrators screen pending.
- [ ] T6 Rehearsal on a private deployment.
- [ ] T7 Cutover with admin and complaints writes paused.
- [ ] T8 Keep Appwrite for 30 days and automate a weekly backup.

## Acceptance

- Same row count and content per table; all 64 photos present and rendering.
- Complaints keep their correlativo and the sequence continues.

## Checks

`npx vitest run`, `npx tsc --noEmit`, `npm run lint:strict`.

T2 evidence: `StoredImage.test.ts` failed before the change and passes after it; 946 unit tests, type-check and strict lint pass. All 47 photos referenced by the live home and catalog return 200 from their original URL.

T3 code evidence: new tests failed before the change and pass after it; 1025 unit tests, type-check, strict lint and `next build` pass. The dry run of `scripts/photos-to-r2.mjs` checked all 64 photos: 8.50 MB of originals become 1.68 MB (400), 4.01 MB (800), 5.03 MB (1600) and 4.95 MB (link previews). `--apply` was exercised only against a local fake R2, never the real bucket.

T4 evidence: 209 rows in 15 tables imported on `rehearsal` and compared row by row; 11 integration tests pass there (40 concurrent increments without repeats, rollback, conflicts, foreign keys). A production build on that data served 35/35 products, 6/6 categories and 187 photo URLs from R2, with no Appwrite photo left. 1054 unit tests, type-check, strict lint and `next build` pass.

## Decisions

- Foreign keys are enabled: the backup has no orphans and every write creates parents first. Product relations and color or flower assignments cascade; a category in use cannot be deleted.
- A hidden `sequence` column keeps the Appwrite insertion order, which breaks ties when products share `display_order`.
- Neon is used only with `DATA_PROVIDER=neon`; setting `DATABASE_URL` alone changes nothing.

## Open questions

- Vercel plan (Hobby does not allow commercial use).

## Next step

Login with `better-auth` and the Administrators screen, then a private deployment for T6. Data changed in Appwrite after the backup needs a new backup, photo copy and import (`--replace`) before the cutover.
