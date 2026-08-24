import {
  BUTTONS,
  adminCancelKeyboard,
  adminFieldKeyboard,
  adminInlineKeyboard,
  adminReplyKeyboard,
} from "./keyboards.js";

const ADMIN_SESSION_TTL_MS = 30 * 60 * 1_000;
const ALLOWED_DOCUMENT_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ADMIN_BUTTONS = new Set([
  BUTTONS.ADMIN_SITE,
  BUTTONS.ADMIN_ADD,
  BUTTONS.ADMIN_GALLERY,
  BUTTONS.ADMIN_DRAFTS,
  BUTTONS.ADMIN_REFRESH,
  BUTTONS.ADMIN_BACK,
]);
const PUBLIC_BUTTONS = new Set([
  BUTTONS.NEW_LEAD,
  BUTTONS.CALCULATE,
  BUTTONS.SERVICES,
  BUTTONS.PROCESS,
  BUTTONS.CONTACTS,
  BUTTONS.HELP,
  BUTTONS.MAIN_MENU,
]);

const FIELD_DEFINITIONS = Object.freeze({
  tr: { key: "titleRu", label: "Название RU", kind: "title" },
  te: { key: "titleEn", label: "Название EN", kind: "title" },
  dr: { key: "descriptionRu", label: "Описание RU", kind: "description" },
  de: { key: "descriptionEn", label: "Описание EN", kind: "description" },
  ar: { key: "altRu", label: "Alt RU", kind: "alt" },
  ae: { key: "altEn", label: "Alt EN", kind: "alt" },
});

function cleanText(value, maxLength) {
  return String(value ?? "").replace(/\s+/gu, " ").trim().slice(0, maxLength);
}

function cleanMultiline(value, maxLength) {
  return String(value ?? "").replace(/\r\n?/gu, "\n").trim().slice(0, maxLength);
}

function truncate(value, maxLength = 180) {
  const text = String(value ?? "").trim();
  return text.length <= maxLength ? text : `${text.slice(0, maxLength - 1)}…`;
}

function mediaUrl(siteUrl, mediaPath) {
  return new URL(mediaPath, siteUrl).toString();
}

function photoValue(photo, code) {
  const values = {
    tr: photo.title.ru,
    te: photo.title.en,
    dr: photo.description.ru,
    de: photo.description.en,
    ar: photo.alt.ru,
    ae: photo.alt.en,
  };
  return values[code] ?? "";
}

function photoSummary(photo, index, total) {
  return [
    `🖼 ${index + 1} из ${total}`,
    `🆔 ${photo.id}`,
    `👁 ${photo.published ? "Опубликовано" : "Черновик"}`,
    `⭐ ${photo.featured ? "Избранное" : "Обычное"}`,
    `🇷🇺 ${truncate(photo.title.ru || "Без названия", 90)}`,
    `📝 RU: ${truncate(photo.description.ru || "без описания")}`,
    `📝 EN: ${truncate(photo.description.en || "without description")}`,
  ].join("\n");
}

function photoCardKeyboard(photo, index, total) {
  const navigation = [];
  if (index > 0) navigation.push({ text: "⬅️ Предыдущая", callback_data: "ga:page:-1" });
  if (index < total - 1) navigation.push({ text: "Следующая ➡️", callback_data: "ga:page:1" });

  const rows = [];
  if (navigation.length) rows.push(navigation);
  rows.push([
    { text: "✏️ Описание", callback_data: `ga:field:dr:${photo.id}` },
    { text: "⚙️ Поля", callback_data: `ga:advanced:${photo.id}` },
  ]);
  rows.push([
    {
      text: photo.published ? "🙈 Скрыть" : "✅ Опубликовать",
      callback_data: `ga:published:${photo.id}`,
    },
    {
      text: photo.featured ? "☆ Убрать избранное" : "⭐ В избранное",
      callback_data: `ga:featured:${photo.id}`,
    },
  ]);
  rows.push([
    { text: "⬆️ Выше", callback_data: `ga:up:${photo.id}` },
    { text: "⬇️ Ниже", callback_data: `ga:down:${photo.id}` },
  ]);
  rows.push([{ text: "🗑 Удалить", callback_data: `ga:delete:${photo.id}` }]);
  rows.push([{ text: "↩️ Админ-меню", callback_data: "ga:menu" }]);
  return { inline_keyboard: rows };
}

function advancedKeyboard(photo) {
  return {
    inline_keyboard: [
      [
        { text: "🇷🇺 Название", callback_data: `ga:field:tr:${photo.id}` },
        { text: "🇬🇧 Title", callback_data: `ga:field:te:${photo.id}` },
      ],
      [
        { text: "🇷🇺 Описание", callback_data: `ga:field:dr:${photo.id}` },
        { text: "🇬🇧 Description", callback_data: `ga:field:de:${photo.id}` },
      ],
      [
        { text: "🇷🇺 Alt", callback_data: `ga:field:ar:${photo.id}` },
        { text: "🇬🇧 Alt", callback_data: `ga:field:ae:${photo.id}` },
      ],
      [
        {
          text: photo.featured ? "☆ Убрать избранное" : "⭐ В избранное",
          callback_data: `ga:featured:${photo.id}`,
        },
      ],
      [{ text: "↩️ К фотографии", callback_data: `ga:photo:${photo.id}` }],
    ],
  };
}

function draftKeyboard(photo) {
  return {
    inline_keyboard: [
      [{ text: "✅ Опубликовать", callback_data: `ga:publish:${photo.id}` }],
      [
        { text: "✏️ Описание", callback_data: `ga:field:dr:${photo.id}` },
        { text: "⚙️ Расширенные поля", callback_data: `ga:advanced:${photo.id}` },
      ],
      [{ text: "❌ Отменить и удалить", callback_data: `ga:delete:${photo.id}` }],
    ],
  };
}

function fieldPromptKeyboard(definition) {
  return adminFieldKeyboard(definition.kind === "description");
}

function extractTelegramMedia(message) {
  if (Array.isArray(message.photo) && message.photo.length) {
    const photo = message.photo.at(-1);
    return {
      fileId: photo.file_id,
      fileSize: Number(photo.file_size ?? 0),
      mimeType: "image/jpeg",
      fileName: `telegram-${photo.file_unique_id || photo.file_id}.jpg`,
    };
  }

  const document = message.document;
  if (document && ALLOWED_DOCUMENT_TYPES.has(document.mime_type)) {
    const extension = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    }[document.mime_type];
    return {
      fileId: document.file_id,
      fileSize: Number(document.file_size ?? 0),
      mimeType: document.mime_type,
      fileName: cleanText(document.file_name, 120) || `telegram-${document.file_unique_id}.${extension}`,
    };
  }
  return null;
}

function friendlyError(error) {
  if (error?.status === 404) return "Фотография уже удалена или не найдена. Обновите галерею.";
  if (error?.status === 409) return "Галерея изменилась. Обновляю список — повторите действие.";
  if (error?.status === 413) return "Файл слишком большой. Максимум 18 МБ.";
  if (error?.status === 504) return "Сайт долго обрабатывает фотографию. Можно повторить действие.";
  return "Не удалось выполнить действие. Попробуйте ещё раз или вернитесь в админ-меню.";
}

export function createGalleryAdmin({
  client,
  siteClient,
  config,
  logger = console,
  sessions = new Map(),
  showPublicMenu,
}) {
  const adminIds = new Set(config.adminUserIds.map(String));
  if (!String(config.adminChatId).startsWith("-")) adminIds.add(String(config.adminChatId));

  function isAdminUser(userId) {
    return adminIds.has(String(userId));
  }

  function setSession(chatId, session) {
    sessions.set(String(chatId), {
      ...session,
      expiresAt: Date.now() + ADMIN_SESSION_TTL_MS,
    });
  }

  function getSession(chatId) {
    const key = String(chatId);
    const session = sessions.get(key);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      sessions.delete(key);
      return null;
    }
    session.expiresAt = Date.now() + ADMIN_SESSION_TTL_MS;
    return session;
  }

  function clearSession(chatId) {
    sessions.delete(String(chatId));
  }

  function consumeExpiredSession(chatId) {
    const key = String(chatId);
    const session = sessions.get(key);
    if (!session || session.expiresAt > Date.now()) return false;
    sessions.delete(key);
    return true;
  }

  async function showAdminMenu(chatId) {
    clearSession(chatId);
    await client.sendMessage(
      chatId,
      "🛠 Управление сайтом\n\nЗдесь можно загрузить фотографию, изменить подписи, порядок и публикацию либо удалить кадр.",
      { reply_markup: adminReplyKeyboard() },
    );
    await client.sendMessage(chatId, "Выберите действие:", {
      reply_markup: adminInlineKeyboard(),
    });
  }

  async function beginUpload(chatId) {
    setSession(chatId, { stage: "await_media" });
    await client.sendMessage(
      chatId,
      [
        "➕ Отправьте одну фотографию.",
        "",
        "• Обычное фото Telegram сожмёт.",
        "• Документ JPEG, PNG или WebP сохранит исходное качество.",
        "• Максимальный размер — 18 МБ.",
        "• Подпись к сообщению станет описанием RU.",
      ].join("\n"),
      { reply_markup: adminReplyKeyboard() },
    );
  }

  async function sendPhotoCard(chatId, photo, index, total, keyboard = null) {
    const caption = photoSummary(photo, index, total);
    const replyMarkup = keyboard ?? photoCardKeyboard(photo, index, total);
    try {
      await client.sendPhoto(chatId, mediaUrl(config.siteUrl, photo.variants.thumb), {
        caption,
        reply_markup: replyMarkup,
      });
    } catch {
      await client.sendMessage(chatId, `${caption}\n\n⚠️ Telegram не загрузил превью. Действия доступны.`, {
        reply_markup: replyMarkup,
      });
    }
  }

  async function getPhoto(photoId) {
    const photos = await siteClient.listPhotos();
    const index = photos.findIndex((photo) => photo.id === photoId);
    if (index < 0) {
      const error = new Error("Photo not found");
      error.status = 404;
      throw error;
    }
    return { photo: photos[index], photos, index };
  }

  async function showGallery(chatId, filter = "all", requestedPage = 0) {
    const allPhotos = await siteClient.listPhotos();
    const photos = filter === "draft" ? allPhotos.filter((photo) => !photo.published) : allPhotos;
    if (!photos.length) {
      setSession(chatId, { stage: "browse", filter, page: 0 });
      await client.sendMessage(
        chatId,
        filter === "draft" ? "📝 Черновиков нет." : "🖼 Галерея пока пустая.",
        { reply_markup: adminReplyKeyboard() },
      );
      return;
    }

    const page = Math.max(0, Math.min(requestedPage, photos.length - 1));
    setSession(chatId, { stage: "browse", filter, page, photoId: photos[page].id });
    await sendPhotoCard(chatId, photos[page], page, photos.length);
  }

  async function showPhotoById(chatId, photoId) {
    const { photo, photos, index } = await getPhoto(photoId);
    const current = getSession(chatId);
    const filter = current?.filter ?? "all";
    const filtered = filter === "draft" ? photos.filter((item) => !item.published) : photos;
    const filteredIndex = Math.max(0, filtered.findIndex((item) => item.id === photo.id));
    setSession(chatId, {
      stage: "browse",
      filter,
      page: filteredIndex,
      photoId: photo.id,
    });
    await sendPhotoCard(chatId, photo, filteredIndex, filtered.length || 1);
  }

  async function uploadDraft(chatId, file, descriptionRu) {
    await client.sendMessage(chatId, "⏳ Скачиваю и обрабатываю фотографию…");
    try {
      const photo = await siteClient.uploadPhoto({
        buffer: file.buffer,
        fileName: file.fileName,
        mimeType: file.mimeType,
        fields: { descriptionRu },
      });
      setSession(chatId, { stage: "draft_preview", photoId: photo.id });
      await sendPhotoCard(chatId, photo, photo.order, photo.order + 1, draftKeyboard(photo));
      await client.sendMessage(chatId, "Фотография обработана как черновик. Проверьте и опубликуйте.", {
        reply_markup: adminReplyKeyboard(),
      });
    } catch (error) {
      logger.error("Gallery draft upload failed", { error: error.message });
      setSession(chatId, { stage: "upload_failed", file, descriptionRu });
      await client.sendMessage(chatId, friendlyError(error), {
        reply_markup: {
          inline_keyboard: [
            [{ text: "🔁 Повторить", callback_data: "ga:retry-upload" }],
            [{ text: "❌ Отменить", callback_data: "ga:menu" }],
          ],
        },
      });
    }
  }

  async function receiveMedia(message) {
    const chatId = message.chat.id;
    const media = extractTelegramMedia(message);
    if (!media) {
      await client.sendMessage(
        chatId,
        "⚠️ Нужна фотография либо документ JPEG, PNG или WebP.",
      );
      return;
    }
    if (media.fileSize > config.maxPhotoBytes) {
      await client.sendMessage(chatId, "⚠️ Файл больше 18 МБ. Отправьте уменьшенную версию.");
      return;
    }

    try {
      const telegramFile = await client.getFile(media.fileId);
      if (!telegramFile.file_path) throw new Error("Telegram file path is missing");
      if (Number(telegramFile.file_size ?? media.fileSize) > config.maxPhotoBytes) {
        const error = new Error("File is too large");
        error.status = 413;
        throw error;
      }
      const buffer = await client.downloadFile(telegramFile.file_path, {
        maxBytes: config.maxPhotoBytes,
      });
      const file = { ...media, buffer };
      const caption = cleanMultiline(message.caption, 600);
      if (caption) {
        await uploadDraft(chatId, file, caption);
      } else {
        setSession(chatId, { stage: "await_description", file });
        await client.sendMessage(
          chatId,
          "📝 Добавьте описание RU или нажмите «⏭ Пропустить».",
          { reply_markup: adminCancelKeyboard() },
        );
      }
    } catch (error) {
      logger.error("Telegram gallery file download failed", { error: error.message });
      setSession(chatId, { stage: "await_media" });
      await client.sendMessage(chatId, friendlyError(error));
    }
  }

  async function beginFieldEdit(chatId, photoId, fieldCode) {
    const definition = FIELD_DEFINITIONS[fieldCode];
    if (!definition) return;
    const { photo } = await getPhoto(photoId);
    const current = photoValue(photo, fieldCode) || "пусто";
    const previous = getSession(chatId);
    setSession(chatId, {
      stage: "await_field",
      photoId,
      fieldCode,
      filter: previous?.filter ?? "all",
      page: previous?.page ?? 0,
    });
    await client.sendMessage(
      chatId,
      `${definition.label}\n\nСейчас: ${truncate(current, 500)}\n\nОтправьте новое значение.`,
      { reply_markup: fieldPromptKeyboard(definition) },
    );
  }

  function validateFieldValue(definition, text) {
    if (definition.kind === "title") {
      const value = cleanText(text, 120);
      return value ? { ok: true, value } : { ok: false, message: "Название не должно быть пустым." };
    }
    if (definition.kind === "alt") {
      const value = cleanText(text, 220);
      return value.length >= 4
        ? { ok: true, value }
        : { ok: false, message: "Alt-текст должен содержать минимум четыре символа." };
    }
    const value = cleanMultiline(text, 600);
    return value
      ? { ok: true, value }
      : { ok: false, message: "Описание пустое. Для очистки используйте отдельную кнопку." };
  }

  async function receiveFieldValue(message, session) {
    const chatId = message.chat.id;
    const definition = FIELD_DEFINITIONS[session.fieldCode];
    if (!definition) {
      clearSession(chatId);
      return;
    }
    if (message.text === BUTTONS.KEEP || message.text === BUTTONS.ADMIN_BACK) {
      await showPhotoById(chatId, session.photoId);
      return;
    }

    let value;
    if (message.text === BUTTONS.CLEAR && definition.kind === "description") {
      value = "";
    } else {
      const validation = validateFieldValue(definition, message.text);
      if (!validation.ok) {
        await client.sendMessage(chatId, `⚠️ ${validation.message}`);
        return;
      }
      value = validation.value;
    }

    try {
      await siteClient.updatePhoto(session.photoId, { [definition.key]: value });
      await client.sendMessage(chatId, "✅ Поле сохранено.", { reply_markup: adminReplyKeyboard() });
      await showPhotoById(chatId, session.photoId);
    } catch (error) {
      logger.error("Gallery field update failed", { photoId: session.photoId, error: error.message });
      await client.sendMessage(chatId, friendlyError(error));
    }
  }

  async function showAdvanced(chatId, photoId) {
    const { photo } = await getPhoto(photoId);
    await client.sendMessage(
      chatId,
      [
        "⚙️ Расширенные поля",
        `🇷🇺 ${truncate(photo.title.ru || "Без названия", 80)}`,
        `🇬🇧 ${truncate(photo.title.en || "Untitled", 80)}`,
        `Alt RU: ${truncate(photo.alt.ru, 100)}`,
        `Alt EN: ${truncate(photo.alt.en, 100)}`,
      ].join("\n"),
      { reply_markup: advancedKeyboard(photo) },
    );
  }

  async function togglePhoto(chatId, photoId, key) {
    const { photo } = await getPhoto(photoId);
    await siteClient.updatePhoto(photoId, { [key]: !photo[key] });
    await showPhotoById(chatId, photoId);
  }

  async function movePhoto(chatId, photoId, delta) {
    const photos = await siteClient.listPhotos();
    const index = photos.findIndex((photo) => photo.id === photoId);
    if (index < 0) {
      await client.sendMessage(chatId, "Фотография не найдена. Обновите галерею.");
      return;
    }
    const target = index + delta;
    if (target < 0 || target >= photos.length) {
      await client.sendMessage(chatId, "Дальше перемещать некуда.");
      return;
    }
    const ids = photos.map((photo) => photo.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    await siteClient.reorderPhotos(ids);
    await showPhotoById(chatId, photoId);
  }

  async function askDeleteConfirmation(chatId, photoId) {
    const { photo, photos, index } = await getPhoto(photoId);
    const previous = getSession(chatId);
    setSession(chatId, {
      stage: "confirm_delete",
      photoId,
      filter: previous?.filter ?? "all",
      page: previous?.page ?? index,
    });
    await sendPhotoCard(chatId, photo, index, photos.length, {
      inline_keyboard: [
        [{ text: "🗑 Да, удалить", callback_data: `ga:delete-ok:${photo.id}` }],
        [{ text: "↩️ Нет, вернуться", callback_data: `ga:delete-no:${photo.id}` }],
      ],
    });
    await client.sendMessage(chatId, "Удалить именно эту фотографию и все её файлы?");
  }

  async function handleSessionText(message, session) {
    const chatId = message.chat.id;
    if (session.stage === "await_description") {
      if (message.text === BUTTONS.CANCEL || message.text === BUTTONS.ADMIN_BACK) {
        await showAdminMenu(chatId);
        return true;
      }
      const description = message.text === BUTTONS.SKIP ? "" : cleanMultiline(message.text, 600);
      if (!description && message.text !== BUTTONS.SKIP) {
        await client.sendMessage(chatId, "Введите описание или нажмите «⏭ Пропустить». ");
        return true;
      }
      await uploadDraft(chatId, session.file, description);
      return true;
    }
    if (session.stage === "await_field") {
      await receiveFieldValue(message, session);
      return true;
    }
    return false;
  }

  async function handleMessage(message) {
    if (!message?.from || message.from.is_bot || message.chat?.type !== "private") return false;
    const chatId = message.chat.id;
    const text = cleanText(message.text, 200);
    const command = text.split(/\s/u)[0].toLowerCase().replace(/@[^\s]+$/u, "");
    const admin = isAdminUser(message.from.id);

    if (!admin && (command === "/admin" || ADMIN_BUTTONS.has(text))) {
      await client.sendMessage(chatId, "⛔ Управление сайтом доступно только владельцу.");
      return true;
    }
    if (!admin) return false;

    if (consumeExpiredSession(chatId)) {
      await client.sendMessage(chatId, "⌛ Административная сессия истекла через 30 минут бездействия.");
      await showAdminMenu(chatId);
      return true;
    }

    if (command === "/admin" || text === BUTTONS.ADMIN_SITE || text === BUTTONS.ADMIN_BACK) {
      await showAdminMenu(chatId);
      return true;
    }
    if (PUBLIC_BUTTONS.has(text) || command === "/start" || command === "/menu") {
      clearSession(chatId);
      return false;
    }
    if ((command === "/cancel" || text === BUTTONS.CANCEL) && getSession(chatId)) {
      await showAdminMenu(chatId);
      return true;
    }
    if (text === BUTTONS.ADMIN_ADD) {
      const active = getSession(chatId);
      if (active && active.stage !== "browse") {
        await client.sendMessage(
          chatId,
          "Сначала завершите или отмените текущую операцию. Черновики можно открыть через админ-меню.",
        );
        return true;
      }
      await beginUpload(chatId);
      return true;
    }
    if (text === BUTTONS.ADMIN_GALLERY) {
      await showGallery(chatId, "all");
      return true;
    }
    if (text === BUTTONS.ADMIN_DRAFTS) {
      await showGallery(chatId, "draft");
      return true;
    }
    if (text === BUTTONS.ADMIN_REFRESH) {
      const session = getSession(chatId);
      if (session?.stage === "browse") await showGallery(chatId, session.filter, session.page);
      else await showAdminMenu(chatId);
      return true;
    }

    const session = getSession(chatId);
    const hasMedia = Array.isArray(message.photo) || message.document;
    if (hasMedia && (!session || session.stage === "await_media")) {
      if (!session) setSession(chatId, { stage: "await_media" });
      await receiveMedia(message);
      return true;
    }
    if (session && (await handleSessionText(message, session))) return true;
    return false;
  }

  async function handleCallback(callback) {
    if (!callback?.data?.startsWith("ga:")) return false;
    if (!isAdminUser(callback.from?.id)) {
      await client.answerCallbackQuery(callback.id, {
        text: "⛔ Доступно только владельцу",
        show_alert: true,
      });
      return true;
    }

    const chatId = callback.message?.chat?.id;
    if (!chatId || callback.message.chat.type !== "private") {
      await client.answerCallbackQuery(callback.id, { text: "Откройте личный чат с ботом" });
      return true;
    }
    await client.answerCallbackQuery(callback.id);

    try {
      const data = callback.data;
      if (data === "ga:menu") {
        await showAdminMenu(chatId);
      } else if (data === "ga:public") {
        clearSession(chatId);
        await showPublicMenu(chatId, callback.from);
      } else if (data === "ga:add") {
        await beginUpload(chatId);
      } else if (data === "ga:list:all") {
        await showGallery(chatId, "all");
      } else if (data === "ga:list:draft") {
        await showGallery(chatId, "draft");
      } else if (data === "ga:retry-upload") {
        const session = getSession(chatId);
        if (session?.stage === "upload_failed") {
          await uploadDraft(chatId, session.file, session.descriptionRu);
        } else {
          await client.sendMessage(chatId, "Сессия загрузки устарела. Отправьте фото заново.");
        }
      } else if (data.startsWith("ga:page:")) {
        const delta = Number(data.slice("ga:page:".length));
        const session = getSession(chatId);
        if (session?.stage === "browse") {
          await showGallery(chatId, session.filter, session.page + delta);
        } else {
          await showGallery(chatId, "all");
        }
      } else {
        const fieldMatch = /^ga:field:(tr|te|dr|de|ar|ae):(.+)$/u.exec(data);
        const actionMatch = /^ga:(photo|advanced|publish|published|featured|up|down|delete|delete-ok|delete-no):(.+)$/u.exec(data);
        if (fieldMatch) {
          await beginFieldEdit(chatId, fieldMatch[2], fieldMatch[1]);
        } else if (actionMatch) {
          const [, action, photoId] = actionMatch;
          if (action === "photo") await showPhotoById(chatId, photoId);
          else if (action === "advanced") await showAdvanced(chatId, photoId);
          else if (action === "publish") {
            await siteClient.updatePhoto(photoId, { published: true });
            await client.sendMessage(chatId, "✅ Фотография опубликована на сайте.", {
              reply_markup: {
                inline_keyboard: [[{ text: "🌐 Открыть галерею", url: `${config.siteUrl}#portfolio` }]],
              },
            });
            await showPhotoById(chatId, photoId);
          } else if (action === "published") await togglePhoto(chatId, photoId, "published");
          else if (action === "featured") await togglePhoto(chatId, photoId, "featured");
          else if (action === "up") await movePhoto(chatId, photoId, -1);
          else if (action === "down") await movePhoto(chatId, photoId, 1);
          else if (action === "delete") await askDeleteConfirmation(chatId, photoId);
          else if (action === "delete-no") await showPhotoById(chatId, photoId);
          else if (action === "delete-ok") {
            const session = getSession(chatId);
            if (session?.stage !== "confirm_delete" || session.photoId !== photoId) {
              await client.sendMessage(chatId, "Подтверждение устарело. Откройте фотографию заново.");
            } else {
              const filter = session.filter;
              const page = session.page;
              await siteClient.deletePhoto(photoId);
              await client.sendMessage(chatId, "✅ Фотография и её файлы удалены.");
              await showGallery(chatId, filter, page);
            }
          }
        } else {
          await client.sendMessage(chatId, "Кнопка устарела. Обновите админ-меню.");
        }
      }
    } catch (error) {
      logger.error("Gallery admin callback failed", { action: callback.data, error: error.message });
      await client.sendMessage(chatId, friendlyError(error));
    }
    return true;
  }

  return {
    sessions,
    isAdminUser,
    clearSession,
    showAdminMenu,
    handleMessage,
    handleCallback,
  };
}
