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
- [x] T5 Neon and R2 adapters behind `DocumentStore`, `AuthProvider` and `ImageStorageProvider`. Images, data, login (`better-auth`, closed sign-up) and the Administrators screen done; selected only with `DATA_PROVIDER=neon`.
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

T5 login evidence: 14 integration tests on `rehearsal` (closed sign-up, single-use and expired links, session revocation, concurrent invitations and removals) and a real browser run with a fake mail server: invitation, password, login, recovery, access removal, product create, edit and delete, and one complaint. Test rows were deleted and the complaints counter restored. 1077 unit tests, type-check, strict lint and `next build` pass.

## Decisions

- Auth tables live in `public` with the `auth_` prefix: a separate schema needs `kysely` as a direct dependency, and Neon's pooler does not accept `search_path` at startup.
- Removing access deletes the account, so the same person can be invited again.

- Foreign keys are enabled: the backup has no orphans and every write creates parents first. Product relations and color or flower assignments cascade; a category in use cannot be deleted.
- A hidden `sequence` column keeps the Appwrite insertion order, which breaks ties when products share `display_order`.
- Neon is used only with `DATA_PROVIDER=neon`; setting `DATABASE_URL` alone changes nothing.

## Open questions

- None. The site stays on Vercel Hobby until the migration ends; then the owner evaluates Pro.

## Next step

A private deployment for T6. Variables the cutover needs: `DATA_PROVIDER`, `DATABASE_URL`, `DATABASE_URL_UNPOOLED` (scripts only), `BETTER_AUTH_SECRET`, `SITE_URL`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `COMPLAINTS_NOTIFY_EMAIL`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL`. After the import, run `scripts/create-admin.mjs` for the first administrator. Data changed in Appwrite after the backup needs a new backup, photo copy and import (`--replace`) before the cutover.
