# Telegram gallery administration

## Summary

The existing public Telegram lead bot gains complete photo-gallery administration for its configured owner. Public visitors keep the current lead experience, while the owner can upload, describe, publish, edit, order, feature, hide and delete website photographs without leaving Telegram.

## Goals

- Make routine portfolio administration possible from Telegram.
- Preserve the public lead bot for every visitor who receives its link.
- Prevent every non-owner account from discovering or invoking administrative actions.

## Non-goals

- Editing general website text or contact settings from Telegram.
- Replacing the existing browser-based admin panel.
- Bulk album import in one interaction; uploads are intentionally processed one photograph at a time.

## Design

Design: none provided. The interaction uses native Telegram reply and inline keyboards.

## Behavior

1. Every Telegram user can open the bot and use the existing lead, pricing, services, process, contacts and help flows.

2. Public behavior does not depend on being subscribed to a channel, belonging to a group or having a pre-approved Telegram account.

3. Exactly the configured owner account can access gallery administration. Matching a username, chat title, forwarded message or group membership never grants access.

4. The owner sees `🛠 Управление сайтом` in both the reply menu and quick inline actions. Other users never see that action.

5. A non-owner who manually sends an admin command or forged callback receives a short access-denied response, and no gallery data or operational detail is disclosed.

6. The owner menu provides actions to add a photograph, browse all photographs, browse unpublished drafts, refresh the current view and return to the public menu.

7. Starting an upload asks the owner to send one Telegram photo or one JPEG, PNG or WebP document. The bot clearly explains that a document preserves the original file quality.

8. Unsupported media, a file over the accepted limit or an unreadable image is rejected without creating a gallery record. The owner can retry or cancel.

9. When a photo message includes a caption, that caption becomes the initial optional Russian description. Without a caption, the bot asks for a Russian description and offers `⏭ Без описания`.

10. The owner can cancel before processing. Cancellation clears the pending upload and returns to the owner menu.

11. A successfully processed image is created as an unpublished draft. It does not appear in the public gallery before explicit publication.

12. After draft creation, the bot shows an actual processed-image preview and a summary containing title, Russian description, English description, publication state, featured state and gallery position.

13. The draft preview offers `✅ Опубликовать`, `✏️ Описание`, `⚙️ Расширенные поля` and `❌ Отменить`. `❌ Отменить` removes the draft and generated image variants after confirmation.

14. Quick description editing changes the Russian description only. Sending an empty value is not accepted; `⏭ Без описания` explicitly clears it.

15. Advanced editing allows independent changes to Russian and English titles, Russian and English descriptions, Russian and English alt text, and featured state. Existing values remain unchanged when an edit is cancelled.

16. Safe defaults are used when optional metadata is absent: a neutral RU/EN title and neutral RU/EN alt text. Descriptions may remain empty.

17. Explicit publication makes the photo appear in the public gallery. The bot confirms success and provides a link to the gallery.

18. The owner can browse all photos one card at a time. Each card shows the processed thumbnail, current position, publication state, featured state and available RU/EN metadata.

19. Gallery navigation provides previous and next actions and remains usable when a photo is concurrently changed or removed. Stale cards refresh instead of mutating the wrong photo.

20. An existing photo can be published, hidden, marked featured, unmarked featured, moved one position up or down, or edited using the same metadata controls as a new draft.

21. Reordering preserves every current gallery photo exactly once. Moving the first photo up or the last photo down is disabled or returns a harmless explanation.

22. Deletion always requires a second confirmation that names and previews the exact target photo. Navigation or another action cancels the pending confirmation.

23. Confirmed deletion removes the target from the admin list and public gallery and removes its generated media variants. It never deletes another photo when the list changes concurrently.

24. A missing or already-deleted photo produces a clear refresh message rather than a generic failure.

25. Upload, processing and mutation actions display pending feedback. Telegram button progress is always dismissed, including failed and unauthorized callbacks.

26. Recoverable network or website errors retain enough interaction state to retry or cancel. Secrets, internal URLs, stack traces and filesystem paths are never shown in Telegram.

27. Administrative interaction state expires after 30 minutes of inactivity. Expiration never publishes or deletes anything automatically; the owner is returned to the owner menu.

28. Starting a new public lead flow cancels only transient Telegram interaction state. It does not mutate an already-created gallery photo.

29. Starting a new upload while another upload is pending requires cancelling or completing the current upload first.

30. The existing browser admin panel continues to upload, edit, order and delete the same gallery records.
