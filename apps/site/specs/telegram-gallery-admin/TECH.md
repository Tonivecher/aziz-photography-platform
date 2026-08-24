# Telegram gallery administration technical specification

## Context

The website already owns the gallery database and image transformation pipeline:

- `server/index.ts:118` configures an 18 MB in-memory upload with JPEG, PNG and WebP MIME filtering.
- `server/index.ts:243-365` validates metadata and implements browser-session upload, update, reorder and delete routes.
- `server/images.ts:15-58` validates pixel count, applies orientation and writes AVIF, WebP, JPEG and thumbnail variants.
- `server/images.ts:61-66` removes every generated variant for a photo ID.
- `deploy/aziz.tonivecher.online.conf:37-45` currently proxies every HTTPS path to the website process on `127.0.0.1:8787`.

The separate bot process currently owns public lead interactions:

- `../src/bot.js:51-486` handles public messages, callbacks, lead sessions and manager status callbacks.
- `../src/keyboards.js:14-44` builds the current public reply and inline menus.
- `../src/telegram.js:43-141` wraps Bot API calls but does not yet download Telegram files or send photo previews.

`PRODUCT.md` is the source of truth for user-visible behavior.

## Proposed changes

### Website photo service

Extract shared gallery operations from `server/index.ts` into `server/photos.ts`:

- Serialize and list public/admin photos.
- Validate full and partial metadata.
- Create a draft from an uploaded buffer through the existing `processImage` function.
- Update metadata and publication state.
- Validate and persist complete ordering.
- Delete a database row and its generated variants.

Existing browser admin routes call the same service, preserving Behavior 30 and preventing a second implementation of image ownership.

### Internal API authentication

Add `TELEGRAM_ADMIN_API_SECRET` to website configuration and production configuration checks. Add middleware that:

- Accepts only `Authorization: Bearer <secret>`.
- Compares the presented and configured secrets in constant time.
- Returns the same sanitized `401` for missing and incorrect values.
- Applies a dedicated rate limiter before multipart processing.
- Logs method, action, status and photo ID without logging credentials or image content.

Register these routes under `/api/internal/photos`:

- `GET /` — complete admin list.
- `POST /` — single multipart draft upload; publication is always false at creation.
- `PATCH /:id` — partial validated metadata/publication changes.
- `POST /reorder` — validated full list of current IDs.
- `DELETE /:id` — exact-ID removal.

The same-origin browser mutation guard explicitly defers `/api/internal/` to internal authentication. The deployed Nginx vhost adds an exact prefix location that returns `404`, so public traffic cannot reach the internal router even with a guessed credential.

### Bot website client

Add `src/site-admin-client.js` with bounded-time requests to the localhost website API:

- List photos.
- Upload a `Buffer` using `FormData` and `Blob`.
- Patch one or more metadata fields.
- Reorder a complete ID list.
- Delete one exact ID.

The client maps sanitized website errors to stable bot-facing messages and never includes the bearer secret in thrown errors or logs. Bot configuration gains `SITE_ADMIN_URL`, `SITE_ADMIN_SECRET`, an explicit owner ID list and the existing site public URL.

### Telegram file support

Extend `TelegramClient` with:

- `getFile(fileId)`.
- Authenticated Telegram file download with byte limit and abort timeout.
- `sendPhoto(chatId, photo, options)` for processed-thumbnail previews.

The bot selects the largest `message.photo` variant or accepts an allowed document. It checks declared size/type before download and relies on the website's `sharp` validation as the authoritative content check.

### Owner administration controller

Add `src/gallery-admin.js` as a separate owner-only state machine. `src/bot.js` delegates owner commands, media and admin callbacks to it before public lead handling.

State is stored separately from lead sessions and contains only one active owner interaction:

- Awaiting media.
- Awaiting quick Russian description.
- Draft preview.
- Awaiting one selected metadata field.
- Browsing a photo card.
- Awaiting deletion confirmation.

Every entrypoint invokes `isAdminUser(from.id)` before reading gallery state or calling the website. Callback data includes the exact photo UUID and remains below 64 bytes. State expiry drops buffers and navigation state but performs no automatic website mutation, matching Behavior 27.

`src/keyboards.js` receives an owner flag and adds admin actions only for the owner. Public keyboard output remains byte-for-byte equivalent for non-owners where practical.

### Deployment

- Generate one random secret and install it in `/etc/aziz-photography.env` and `/etc/aziz-telegram-bot.env` without printing it.
- Build the website from the clean source clone.
- Back up SQLite, WAL/SHM state and media inventory.
- Deploy a new immutable website release, switch the `current` symlink and restart `aziz-photography.service` with rollback on failed health checks.
- Sync the bot code, restart `aziz-telegram-bot.service` and confirm zero restart loops.

## End-to-end flow

1. Owner sends a Telegram photo.
2. Bot validates owner and Telegram metadata, downloads the file and keeps it in the expiring admin state.
3. Owner supplies or skips the Russian description.
4. Bot uploads the buffer to the internal API as a draft.
5. Website validates and processes image variants, inserts SQLite row and returns serialized admin metadata.
6. Bot renders the processed public thumbnail and draft controls.
7. Owner publishes; bot patches the exact photo ID.
8. Public `/api/site` and gallery include the new photo.
9. Later edit/reorder/hide/delete actions follow the same exact-ID internal API path.

## Testing and validation

### Website

- Integration tests cover missing/wrong/correct secret, proving Behaviors 3, 5 and 26.
- Upload tests cover allowed images, unsupported content, defaults and forced draft state for Behaviors 7-13 and 16.
- Patch, reorder, publication and delete tests cover Behaviors 14-24 and 30.
- Public route tests confirm internal routes are absent from normal site payload and public behavior remains unchanged.

### Bot

- Unit tests compare owner/non-owner menus and forged admin entrypoints for Behaviors 1-6.
- State-machine tests cover file selection, caption/description, draft preview, advanced fields, publication, cancellation, expiry and retry for Behaviors 7-17 and 25-29.
- Gallery-card tests cover pagination, stale IDs, toggles, reorder bounds and exact delete confirmation for Behaviors 18-24.
- Telegram client tests verify permanent-error handling, file-size bounds and credential-safe errors.

### Build and live acceptance

- Run website `npm test`, `npm run typecheck` and `npm run build`.
- Run bot `npm test` and syntax checks.
- Verify Nginx configuration and public `404` for `/api/internal/`.
- Use a real Telegram-hosted image file in production: draft upload, Russian description, publish, `/api/site` presence, HTTP 200 for every generated variant and rendered gallery inspection.
- Delete only the created test photo through the same internal API action, then verify `/api/site` absence and HTTP 404 for its generated media.
- Confirm both systemd services are active with zero restarts and the public site remains HTTP 200.

## Risks and mitigations

- Two polling processes can produce Telegram conflicts: stop the local bot before restarting production polling.
- Public access to internal API: block the prefix in Nginx and require a high-entropy secret at the application layer.
- Partial image processing: delete generated variants if database insertion fails.
- Wrong-photo deletion after reorder: callbacks and confirmations carry immutable photo IDs, never list positions.
- Production data loss: back up SQLite plus media inventory before deployment and delete only an E2E-created test record during verification.
