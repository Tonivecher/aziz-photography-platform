# Telegram gallery administration design

## Goal

Allow the configured Telegram owner to administer the website photo gallery from the existing public lead bot. Public visitors keep the current lead flow. Only the configured owner receives and can execute gallery actions.

## Architecture

- The website backend remains the single owner of SQLite records, image processing and media files.
- The bot calls a dedicated internal API on `127.0.0.1:8787` using a separate random bearer secret.
- Nginx returns `404` for `/api/internal/` so the API is unavailable through the public website.
- Internal API authentication uses constant-time secret comparison and a dedicated rate limiter.
- The bot checks the Telegram user ID in every admin message and callback handler. Hiding buttons is not treated as authorization.
- Existing `sharp` processing creates AVIF, WebP, JPEG fallback and thumbnail variants. Existing pixel and file-size limits remain authoritative.

## Telegram workflow

### Public users

- Keep the lead, pricing, services, process, contacts and help actions unchanged.
- Never display gallery administration buttons.
- Reject manually entered admin commands and forged callback data.

### Owner menu

- Add `🛠 Управление сайтом` to the owner's reply and inline menus.
- Gallery actions: add photo, browse gallery, drafts, refresh and return to the public menu.

### Upload

1. Owner selects `➕ Добавить фото` and sends a Telegram photo or JPEG/PNG/WebP document.
2. The highest-quality Telegram file is downloaded after size and type checks.
3. Telegram caption becomes the optional Russian description. Without a caption, the bot asks for a description or `⏭ Без описания`.
4. The website processes the image as an unpublished draft.
5. Bot shows a preview and summary with `✅ Опубликовать`, `✏️ Описание`, `⚙️ Расширенные поля` and `❌ Отменить`.
6. Advanced fields allow optional RU/EN title and description, RU/EN alt text, and featured state.
7. Only explicit confirmation publishes the photo.

### Gallery management

- Paginated photo cards show thumbnail, position, publication state, featured state and descriptions.
- Actions: edit description, edit advanced fields, publish/hide, toggle featured, move up/down and delete.
- Delete requires a second confirmation tied to the exact photo ID.
- Cancelled draft upload deletes the unpublished draft and generated variants.

## Internal API

- `GET /api/internal/photos` — complete admin list.
- `POST /api/internal/photos` — multipart draft upload.
- `PATCH /api/internal/photos/:id` — partial validated metadata and publication update.
- `POST /api/internal/photos/reorder` — validated complete ordering.
- `DELETE /api/internal/photos/:id` — delete database row and generated variants.

Every response is JSON. Errors are sanitized in production. Audit logs contain action, photo ID and status but never tokens or file contents.

## Safety and validation

- JPEG, PNG and WebP only; 18 MB and 40 megapixel limits.
- `sharp` validates actual image content; MIME and extension alone are insufficient.
- UUID filenames prevent path traversal and collisions.
- Callback data stays under Telegram's 64-byte limit.
- Admin sessions expire after 30 minutes of inactivity.
- Upload, metadata edit and delete failures leave an actionable retry/cancel state.
- Production deployment starts with SQLite and media backups plus a versioned release and rollback symlink.

## Verification

- Website tests: missing/wrong secret, public route blocking, valid upload, malformed file, metadata update, order, publish/hide and delete.
- Bot tests: public/admin menu separation, forged admin message/callback rejection, upload state machine, optional description, advanced fields, confirmation and delete confirmation.
- Run bot tests, website tests, typecheck and production build.
- Live E2E: retrieve a real file through Telegram `getFile`, create draft, add description, publish, verify `/api/site`, generated media URLs and rendered gallery, then delete the test photo and verify API removal plus media `404`.
