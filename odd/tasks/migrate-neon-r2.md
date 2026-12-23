# Migrate Appwrite to Neon and Cloudflare R2

**Objective:** run the site without weekly Appwrite Console visits, losing no data or photos.

**Why:** Appwrite Education ended. The Free plan blocks image transformations (`/preview` returns 403) and pauses projects without Console activity for 7 days.

**Constraints:** copy first, verify, then switch. Nothing is deleted from Appwrite without owner approval. The owner approves every step that touches production. Backups hold personal data from complaints and never enter the repository.

**Route:** T1 and T2 inline (small, understood). T3 to T5 delegated per the writer trigger.

**Delivery strategy:** direct merges to main, no pull requests (owner works alone).

## Tasks

- [x] T1 Full verified backup outside the repository (`scripts/backup-appwrite.mjs`). Run by the owner on 2026-12-22: 16 tables, 214 rows, 64 photos, 2 users; hashes rechecked independently.
- [x] T2 Serve original photos so the live site shows images again. Published on 2026-12-22 (merge ece6da6). Commit e3f61f8.
- [ ] T3 Photos to R2 at `img.kataleyaflowers.com`, with three WebP sizes and compression on upload.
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

## Open questions

- Vercel plan (Hobby does not allow commercial use).
- Whether Neon Auth covers password recovery and the admin role.
- Approval to add `sharp` and an S3 client as dependencies.

## Next step

T3: R2 bucket `kataleya-images` (ENAM) and `img.kataleyaflowers.com` are live. The owner creates a bucket-scoped token and stores it in `.env`, then photos are copied.
