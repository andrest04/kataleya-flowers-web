# Migrate Appwrite to Neon and Cloudflare R2

**Objective:** run the site without weekly Appwrite Console visits, losing no data or photos.

**Why:** Appwrite Education ended. The Free plan blocks image transformations (`/preview` returns 403) and pauses projects without Console activity for 7 days.

**Constraints:** copy first, verify, then switch. Nothing is deleted from Appwrite without owner approval. The owner approves every step that touches production. Backups hold personal data from complaints and never enter the repository.

**Route:** T1 and T2 inline (small, understood). T3 to T5 delegated per the writer trigger.

**Delivery strategy:** direct merges to main, no pull requests (owner works alone).

## Tasks

- [x] T1 Full verified backup outside the repository (`scripts/backup-appwrite.mjs`). Run by the owner on 2026-12-22: 16 tables, 214 rows, 64 photos, 2 users; hashes rechecked independently.
- [x] T2 Serve original photos so the live site shows images again. Published on 2026-12-22 (merge ece6da6). Commit e3f61f8.
- [ ] T3 Photos to R2 at `img.kataleyaflowers.com`, with three WebP sizes and compression on upload. Code ready and tested (efd5f1c, 5b9ff8e, 2194775); photos not copied yet.
- [ ] T4 Create the Neon schema and copy rows with the same IDs and timestamps. `rate_limits` starts empty.
- [ ] T5 Neon and R2 adapters behind `DocumentStore`, `AuthProvider` and `ImageStorageProvider`.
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

## Open questions

- Vercel plan (Hobby does not allow commercial use).
- Whether Neon Auth covers password recovery and the admin role.

## Next step

T3: the owner stores the five `R2_*` variables in `.env`, then runs `node --env-file=.env scripts/photos-to-r2.mjs <backup> --apply`. It writes `url-map.json` inside the backup folder. Rewriting the URLs stored in the database is a separate step that needs approval. Vercel gets the same variables after the code is merged. Photos uploaded after the backup need a new backup before the copy.
