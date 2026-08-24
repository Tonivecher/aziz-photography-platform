import { randomBytes } from "node:crypto";

export class LeadValidationError extends Error {
  constructor(message, fields = []) {
    super(message);
    this.name = "LeadValidationError";
    this.fields = fields;
  }
}

function cleanSingleLine(value, maxLength) {
  return String(value ?? "")
    .replace(/[\u0000-\u001F\u007F]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim()
    .slice(0, maxLength);
}

function cleanMultiline(value, maxLength) {
  return String(value ?? "")
    .replace(/\u0000/gu, "")
    .replace(/\r\n?/gu, "\n")
    .trim()
    .slice(0, maxLength);
}

function cleanPageUrl(value, errors) {
  const raw = cleanSingleLine(value, 500);
  if (!raw) return "";

  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
    return url.toString();
  } catch {
    errors.push("pageUrl");
    return "";
  }
}

export function createLeadId(now = Date.now()) {
  return `${now.toString(36)}-${randomBytes(3).toString("hex")}`;
}

export function normalizeWebsiteLead(payload, now = Date.now()) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new LeadValidationError("Тело заявки должно быть JSON-объектом");
  }

  const errors = [];
  const name = cleanSingleLine(payload.name, 80);
  const phone = cleanSingleLine(payload.phone, 80);
  const email = cleanSingleLine(payload.email, 120);
  const telegram = cleanSingleLine(payload.telegram, 80);
  const directContact = cleanSingleLine(payload.contact, 160);
  const contact = [directContact, phone, email, telegram].filter(Boolean).join(" · ");

  if (name.length < 2) errors.push("name");
  if (contact.length < 3) errors.push("contact, phone, email или telegram");

  const pageUrl = cleanPageUrl(payload.pageUrl, errors);
  if (errors.length) {
    throw new LeadValidationError("Проверьте обязательные поля заявки", errors);
  }

  return Object.freeze({
    id: createLeadId(now),
    channel: "website",
    requestType: cleanSingleLine(payload.requestType, 80) || "Запись на фотосъёмку",
    name,
    contact,
    service: cleanSingleLine(payload.service, 120) || "Не указана",
    message: cleanMultiline(payload.message, 2_000) || "Без комментария",
    source: cleanSingleLine(payload.source, 80) || "Сайт",
    pageUrl,
    consent: payload.consent === true,
    createdAt: new Date(now).toISOString(),
  });
}

export function normalizeTelegramLead(draft, user, now = Date.now()) {
  const name = cleanSingleLine(draft.name, 80);
  const contact = cleanSingleLine(draft.contact, 160);
  if (name.length < 2 || contact.length < 3) {
    throw new LeadValidationError("Не заполнены имя или контакт", ["name", "contact"]);
  }

  return Object.freeze({
    id: createLeadId(now),
    channel: "telegram",
    requestType: cleanSingleLine(draft.requestType, 80) || "Запись на фотосъёмку",
    name,
    contact,
    service: cleanSingleLine(draft.service, 120) || "Не указана",
    message: cleanMultiline(draft.message, 2_000) || "Без комментария",
    source: cleanSingleLine(draft.source, 80) || "Telegram-бот",
    pageUrl: "",
    consent: true,
    telegramUser: {
      id: String(user.id),
      username: cleanSingleLine(user.username, 32),
      displayName: cleanSingleLine([user.first_name, user.last_name].filter(Boolean).join(" "), 80),
    },
    createdAt: new Date(now).toISOString(),
  });
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function formatLeadMessage(lead, timezone = "Europe/Moscow") {
  const created = new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(lead.createdAt));
  const rows = [
    "🆕 <b>Новая заявка</b>",
    "",
    `🔖 <b>Тип:</b> ${escapeHtml(lead.requestType)}`,
    `👤 <b>Имя:</b> ${escapeHtml(lead.name)}`,
    `📱 <b>Контакт:</b> ${escapeHtml(lead.contact)}`,
    `🧰 <b>Услуга:</b> ${escapeHtml(lead.service)}`,
    `🌐 <b>Источник:</b> ${escapeHtml(lead.source)}`,
  ];

  if (lead.telegramUser?.username) {
    rows.push(`✈️ <b>Telegram:</b> @${escapeHtml(lead.telegramUser.username)}`);
  }
  if (lead.pageUrl) rows.push(`🔗 <b>Страница:</b> ${escapeHtml(lead.pageUrl)}`);

  rows.push(
    "",
    "💬 <b>Комментарий:</b>",
    escapeHtml(lead.message),
    "",
    `🕒 <b>Получена:</b> ${escapeHtml(created)}`,
    `🆔 <code>${escapeHtml(lead.id)}</code>`,
    "",
    "Статус: 🆕 Новая",
  );

  return rows.join("\n");
}

export function adminLeadKeyboard(lead) {
  const rows = [
    [
      { text: "✅ В работу", callback_data: `lead:work:${lead.id}` },
      { text: "📞 Связались", callback_data: `lead:contacted:${lead.id}` },
    ],
    [{ text: "🏁 Закрыть", callback_data: `lead:closed:${lead.id}` }],
  ];

  if (lead.telegramUser) {
    const url = lead.telegramUser.username
      ? `https://t.me/${lead.telegramUser.username}`
      : `tg://user?id=${lead.telegramUser.id}`;
    rows.unshift([{ text: "👤 Открыть профиль", url }]);
  }

  return { inline_keyboard: rows };
}

export function createLeadNotifier({ client, config }) {
  return async function notifyLead(lead) {
    await client.sendMessage(config.adminChatId, formatLeadMessage(lead, config.timezone), {
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: adminLeadKeyboard(lead),
    });
    return lead.id;
  };
}
