import {
  BUTTONS,
  cancelReplyKeyboard,
  confirmationInlineKeyboard,
  contactReplyKeyboard,
  detailsReplyKeyboard,
  mainInlineKeyboard,
  mainReplyKeyboard,
  serviceActionKeyboard,
  serviceSelectionKeyboard,
  servicesKeyboard,
} from "./keyboards.js";
import { createGalleryAdmin } from "./gallery-admin.js";
import { normalizeTelegramLead } from "./leads.js";

const SESSION_TTL_MS = 30 * 60 * 1_000;
const BOOKING_START_SOURCES = Object.freeze({
  site_hero: "Сайт / первый экран",
  site_contact: "Сайт / контактный блок",
});
const STATUS_LABELS = Object.freeze({
  work: "✅ В работе",
  contacted: "📞 Связались",
  closed: "🏁 Закрыта",
});

function plainText(value, maxLength) {
  return String(value ?? "").replace(/\s+/gu, " ").trim().slice(0, maxLength);
}

function displayUser(user) {
  const fullName = [user.first_name, user.last_name].filter(Boolean).join(" ").trim();
  return fullName || user.username || String(user.id);
}

function bookingSourceFromStart(text) {
  const match = /^\/start(?:@[A-Za-z0-9_]+)?(?:\s+([A-Za-z0-9_-]{1,64}))?$/iu.exec(text);
  return match?.[1] ? BOOKING_START_SOURCES[match[1]] ?? "" : "";
}

function statusKeyboard(leadId, currentStatus) {
  if (currentStatus === "closed") {
    return {
      inline_keyboard: [[{ text: "↩️ Вернуть в работу", callback_data: `lead:work:${leadId}` }]],
    };
  }

  const buttons = [];
  if (currentStatus !== "work") {
    buttons.push({ text: "✅ В работу", callback_data: `lead:work:${leadId}` });
  }
  if (currentStatus !== "contacted") {
    buttons.push({ text: "📞 Связались", callback_data: `lead:contacted:${leadId}` });
  }

  return {
    inline_keyboard: [buttons, [{ text: "🏁 Закрыть", callback_data: `lead:closed:${leadId}` }]],
  };
}

export function createBot({
  client,
  config,
  notifyLead,
  siteClient,
  logger = console,
  sessions = new Map(),
  adminSessions = new Map(),
}) {
  let galleryAdmin;

  function publicReplyKeyboard(userId) {
    return mainReplyKeyboard({ isAdmin: galleryAdmin?.isAdminUser(userId) ?? false });
  }

  function publicInlineKeyboard(userId) {
    return mainInlineKeyboard(config, { isAdmin: galleryAdmin?.isAdminUser(userId) ?? false });
  }
  function getSession(chatId) {
    const session = sessions.get(String(chatId));
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      sessions.delete(String(chatId));
      return null;
    }
    session.expiresAt = Date.now() + SESSION_TTL_MS;
    return session;
  }

  async function showMainMenu(chatId, user = {}) {
    const greeting = user.first_name ? `, ${plainText(user.first_name, 40)}` : "";
    await client.sendMessage(
      chatId,
      `Здравствуйте${greeting}! Я помогу записаться на фотосъёмку к Азизу. Выберите действие на нижней клавиатуре.`,
      { reply_markup: publicReplyKeyboard(user.id) },
    );
    await client.sendMessage(chatId, "⚡ Быстрые действия:", {
      reply_markup: publicInlineKeyboard(user.id),
    });
  }

  async function showContacts(chatId, userId) {
    const rows = [`📞 Контакты «${config.companyName}»`];
    if (config.companyPhone) rows.push(`Телефон: ${config.companyPhone}`);
    if (config.managerTelegram) rows.push(`Telegram: @${config.managerTelegram}`);
    if (config.siteUrl) rows.push(`Сайт: ${config.siteUrl}`);
    if (rows.length === 1) rows.push("Контактные данные скоро появятся.");

    await client.sendMessage(chatId, rows.join("\n"), {
      disable_web_page_preview: true,
      reply_markup: publicReplyKeyboard(userId),
    });
    await client.sendMessage(chatId, "Можно сразу выбрать действие:", {
      reply_markup: publicInlineKeyboard(userId),
    });
  }

  async function showHelp(chatId, userId) {
    await client.sendMessage(
      chatId,
      [
        "❓ Как пользоваться ботом",
        "",
        `${BUTTONS.NEW_LEAD} — записаться на фотосъёмку.`,
        `${BUTTONS.CALCULATE} — запросить стоимость съёмки.`,
        `${BUTTONS.SERVICES} — выбрать формат съёмки.`,
        `${BUTTONS.PROCESS} — узнать порядок работы.`,
        `${BUTTONS.CONTACTS} — открыть контакты.`,
        `${BUTTONS.CANCEL} или /cancel — прервать заполнение.`,
        "",
        "После отправки заявки менеджер получит её сразу в Telegram.",
      ].join("\n"),
      { reply_markup: publicReplyKeyboard(userId) },
    );
  }

  async function showServices(chatId) {
    const list = config.services.map((service, index) => `${index + 1}. ${service}`).join("\n");
    await client.sendMessage(chatId, `🧰 Услуги\n\n${list}\n\nНажмите нужный пункт:`, {
      reply_markup: servicesKeyboard(config.services),
    });
  }

  async function showProcess(chatId, userId) {
    await client.sendMessage(
      chatId,
      [
        "📋 Как проходит съёмка",
        "",
        "1️⃣ Вы оставляете заявку и выбираете формат.",
        "2️⃣ Азиз связывается с вами и уточняет идею, место и дату.",
        "3️⃣ Вы согласовываете детали и проводите съёмку.",
        "4️⃣ После обработки получаете готовые фотографии.",
        "",
        "Точные сроки, стоимость и состав результата согласовываются лично.",
      ].join("\n"),
      { reply_markup: publicReplyKeyboard(userId) },
    );
    await client.sendMessage(chatId, "Готовы обсудить съёмку?", {
      reply_markup: publicInlineKeyboard(userId),
    });
  }

  function createSession(chatId, requestType, service = "", source = "Telegram-бот") {
    const steps = service ? ["name", "contact", "details"] : ["name", "contact", "service", "details"];
    const session = {
      steps,
      index: 0,
      draft: { requestType, service, source },
      expiresAt: Date.now() + SESSION_TTL_MS,
    };
    sessions.set(String(chatId), session);
    return session;
  }

  async function askCurrentStep(chatId, session) {
    const step = session.steps[session.index];
    const progress = `Шаг ${session.index + 1} из ${session.steps.length}.`;

    if (step === "name") {
      await client.sendMessage(chatId, `${progress} 👤 Как вас зовут?`, {
        reply_markup: cancelReplyKeyboard(),
      });
      return;
    }
    if (step === "contact") {
      await client.sendMessage(
        chatId,
        `${progress} 📱 Отправьте номер кнопкой ниже или напишите телефон, email либо @username.`,
        { reply_markup: contactReplyKeyboard() },
      );
      return;
    }
    if (step === "service") {
      await client.sendMessage(chatId, `${progress} 🧰 Выберите услугу:`, {
        reply_markup: serviceSelectionKeyboard(config.services),
      });
      return;
    }

    await client.sendMessage(
      chatId,
      `${progress} 💬 Коротко опишите задачу. Если добавить нечего — нажмите «${BUTTONS.SKIP}».`,
      { reply_markup: detailsReplyKeyboard() },
    );
  }

  async function startApplication(chatId, requestType, service = "", source = "Telegram-бот") {
    const session = createSession(chatId, requestType, service, source);
    await client.sendMessage(
      chatId,
      requestType === "Запрос стоимости"
        ? "💰 Заполним короткую заявку, чтобы Азиз рассчитал стоимость."
        : "📸 Заполним короткую заявку на фотосъёмку.",
    );
    await askCurrentStep(chatId, session);
  }

  async function submitApplication(chatId, session, user) {
    try {
      const lead = normalizeTelegramLead(session.draft, user);
      await notifyLead(lead);
      sessions.delete(String(chatId));
      await client.sendMessage(
        chatId,
        `✅ Заявка ${lead.id} отправлена. Менеджер свяжется с вами по указанному контакту.`,
        { reply_markup: publicReplyKeyboard(user.id) },
      );
      await client.sendMessage(chatId, "Что хотите сделать дальше?", {
        reply_markup: confirmationInlineKeyboard(config),
      });
    } catch (error) {
      logger.error("Не удалось отправить заявку из Telegram", { error: error.message });
      session.submitFailed = true;
      await client.sendMessage(
        chatId,
        "⚠️ Не удалось отправить заявку. Данные сохранены на 30 минут — нажмите повторную отправку.",
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: "🔁 Повторить отправку", callback_data: "form:retry" }],
              [{ text: "❌ Отменить", callback_data: "form:cancel" }],
            ],
          },
        },
      );
    }
  }

  async function advanceTextStep(message, session) {
    const chatId = message.chat.id;
    const step = session.steps[session.index];
    const text = plainText(message.text, step === "details" ? 2_000 : 160);

    if (step === "name") {
      if (text.length < 2) {
        await client.sendMessage(chatId, "⚠️ Напишите имя минимум из двух символов.");
        return;
      }
      session.draft.name = text.slice(0, 80);
    } else if (step === "contact") {
      const contact = message.contact?.phone_number || text;
      if (plainText(contact, 160).length < 3) {
        await client.sendMessage(chatId, "⚠️ Укажите телефон, email или Telegram username.");
        return;
      }
      session.draft.contact = plainText(contact, 160);
    } else if (step === "service") {
      if (text.length < 2) {
        await client.sendMessage(chatId, "⚠️ Выберите кнопку услуги или напишите её название.");
        return;
      }
      session.draft.service = text.slice(0, 120);
    } else {
      session.draft.message = text === BUTTONS.SKIP ? "" : String(message.text ?? "").trim().slice(0, 2_000);
    }

    session.index += 1;
    if (session.index >= session.steps.length) {
      await submitApplication(chatId, session, message.from);
      return;
    }
    await askCurrentStep(chatId, session);
  }

  async function handleMessage(message) {
    if (!message?.chat || !message.from || message.from.is_bot) return;
    const chatId = message.chat.id;
    const text = plainText(message.text, 200);
    const command = text.split(/\s/u)[0].toLowerCase().replace(/@[^\s]+$/u, "");

    if (message.chat.type !== "private") {
      if (command === "/start" || command === "/menu") {
        await client.sendMessage(chatId, "Откройте личный чат с ботом — форма заявки работает там.");
      }
      return;
    }

    if (command === "/start") {
      sessions.delete(String(chatId));
      const source = bookingSourceFromStart(text);
      if (source) {
        await startApplication(chatId, "Запись на фотосъёмку", "", source);
      } else {
        await showMainMenu(chatId, message.from);
      }
      return;
    }
    if (command === "/menu" || text === BUTTONS.MAIN_MENU) {
      sessions.delete(String(chatId));
      await showMainMenu(chatId, message.from);
      return;
    }
    if (command === "/cancel" || text === BUTTONS.CANCEL) {
      const existed = sessions.delete(String(chatId));
      await client.sendMessage(
        chatId,
        existed ? "✅ Заполнение отменено." : "Активной заявки нет.",
        { reply_markup: publicReplyKeyboard(message.from.id) },
      );
      return;
    }
    if (command === "/help" || text === BUTTONS.HELP) {
      await showHelp(chatId, message.from.id);
      return;
    }
    if (text === BUTTONS.NEW_LEAD) {
      await startApplication(chatId, "Запись на фотосъёмку");
      return;
    }
    if (text === BUTTONS.CALCULATE) {
      await startApplication(chatId, "Запрос стоимости");
      return;
    }
    if (text === BUTTONS.SERVICES) {
      await showServices(chatId);
      return;
    }
    if (text === BUTTONS.PROCESS) {
      await showProcess(chatId, message.from.id);
      return;
    }
    if (text === BUTTONS.CONTACTS) {
      await showContacts(chatId, message.from.id);
      return;
    }
    if (command.startsWith("/")) {
      await showHelp(chatId, message.from.id);
      return;
    }

    const session = getSession(chatId);
    if (session) {
      if (session.submitFailed) {
        await client.sendMessage(
          chatId,
          "⚠️ Заявка ждёт повторной отправки. Нажмите inline-кнопку выше или отмените заполнение.",
        );
        return;
      }
      await advanceTextStep(message, session);
      return;
    }

    await client.sendMessage(chatId, "Не понял сообщение. Выберите действие на клавиатуре 👇", {
      reply_markup: publicReplyKeyboard(message.from.id),
    });
  }

  function canManageLead(callback) {
    const chatId = String(callback.message?.chat?.id ?? "");
    if (chatId !== String(config.adminChatId)) return false;

    if (config.adminUserIds.length) {
      return config.adminUserIds.includes(String(callback.from.id));
    }

    return !config.adminChatId.startsWith("-") && String(callback.from.id) === config.adminChatId;
  }

  async function handleLeadStatus(callback, status, leadId) {
    if (!canManageLead(callback)) {
      await client.answerCallbackQuery(callback.id, {
        text: "⛔ Недостаточно прав",
        show_alert: true,
      });
      return;
    }

    await client.answerCallbackQuery(callback.id, { text: STATUS_LABELS[status] });
    const originalText = String(callback.message.text ?? "").replace(
      /\n\nСтатус:[\s\S]*$/u,
      "",
    );
    const changedAt = new Intl.DateTimeFormat("ru-RU", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: config.timezone,
    }).format(new Date());
    const updatedText = [
      originalText,
      "",
      `Статус: ${STATUS_LABELS[status]}`,
      `Обновил: ${displayUser(callback.from)}`,
      `Время: ${changedAt}`,
    ].join("\n");

    await client.editMessageText(
      callback.message.chat.id,
      callback.message.message_id,
      updatedText,
      { reply_markup: statusKeyboard(leadId, status), disable_web_page_preview: true },
    );
  }

  async function handleCallback(callback) {
    if (!callback?.id || !callback.from || !callback.data) return;
    const statusMatch = /^lead:(work|contacted|closed):([a-z0-9-]+)$/u.exec(callback.data);
    if (statusMatch) {
      await handleLeadStatus(callback, statusMatch[1], statusMatch[2]);
      return;
    }

    const chatId = callback.message?.chat?.id;
    if (!chatId || callback.message.chat.type !== "private") {
      await client.answerCallbackQuery(callback.id, { text: "Откройте личный чат с ботом" });
      return;
    }

    if (callback.data === "menu:new") {
      galleryAdmin.clearSession(chatId);
      await client.answerCallbackQuery(callback.id, { text: "Открываю форму" });
      await startApplication(chatId, "Запись на фотосъёмку");
      return;
    }
    if (callback.data === "menu:calculate") {
      galleryAdmin.clearSession(chatId);
      await client.answerCallbackQuery(callback.id, { text: "Открываю расчёт" });
      await startApplication(chatId, "Запрос стоимости");
      return;
    }
    if (callback.data === "menu:services") {
      await client.answerCallbackQuery(callback.id);
      await showServices(chatId);
      return;
    }
    if (callback.data === "menu:process") {
      await client.answerCallbackQuery(callback.id);
      await showProcess(chatId, callback.from.id);
      return;
    }
    if (callback.data === "menu:home") {
      await client.answerCallbackQuery(callback.id);
      await showMainMenu(chatId, callback.from);
      return;
    }
    if (callback.data === "form:cancel") {
      sessions.delete(String(chatId));
      await client.answerCallbackQuery(callback.id, { text: "Заявка отменена" });
      await client.sendMessage(chatId, "✅ Заполнение отменено.", {
        reply_markup: publicReplyKeyboard(callback.from.id),
      });
      return;
    }
    if (callback.data === "form:retry") {
      const session = getSession(chatId);
      await client.answerCallbackQuery(callback.id, {
        text: session ? "Повторяю отправку" : "Форма устарела",
      });
      if (session) await submitApplication(chatId, session, callback.from);
      return;
    }

    const serviceMatch = /^form:service:(\d{1,2})$/u.exec(callback.data);
    if (serviceMatch) {
      const session = getSession(chatId);
      const index = Number(serviceMatch[1]);
      if (!session || session.steps[session.index] !== "service" || !config.services[index]) {
        await client.answerCallbackQuery(callback.id, {
          text: "Кнопка устарела. Начните заявку заново.",
          show_alert: true,
        });
        return;
      }
      await client.answerCallbackQuery(callback.id, { text: `Выбрано: ${config.services[index]}` });
      session.draft.service = config.services[index];
      session.index += 1;
      await askCurrentStep(chatId, session);
      return;
    }

    const browseMatch = /^browse:(\d{1,2})$/u.exec(callback.data);
    if (browseMatch) {
      const index = Number(browseMatch[1]);
      const service = config.services[index];
      await client.answerCallbackQuery(callback.id, { text: service ? "Услуга выбрана" : "Кнопка устарела" });
      if (service) {
        await client.sendMessage(
          chatId,
          `🧰 ${service}\n\nОставьте заявку — менеджер уточнит детали, сроки и стоимость.`,
          { reply_markup: serviceActionKeyboard(index) },
        );
      }
      return;
    }

    const applyMatch = /^apply:(\d{1,2})$/u.exec(callback.data);
    if (applyMatch) {
      const index = Number(applyMatch[1]);
      const service = config.services[index];
      await client.answerCallbackQuery(callback.id, { text: service ? "Открываю форму" : "Кнопка устарела" });
      if (service) await startApplication(chatId, "Запись на фотосъёмку", service);
      return;
    }

    await client.answerCallbackQuery(callback.id, { text: "Кнопка устарела" });
  }

  galleryAdmin = createGalleryAdmin({
    client,
    siteClient,
    config,
    logger,
    sessions: adminSessions,
    showPublicMenu: showMainMenu,
  });

  return {
    sessions,
    adminSessions,
    async handleUpdate(update) {
      if (update.message) {
        if (await galleryAdmin.handleMessage(update.message)) return;
        await handleMessage(update.message);
      } else if (update.callback_query) {
        if (await galleryAdmin.handleCallback(update.callback_query)) return;
        await handleCallback(update.callback_query);
      }
    },
  };
}
