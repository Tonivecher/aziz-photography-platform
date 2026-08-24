export const BUTTONS = Object.freeze({
  NEW_LEAD: "📸 Записаться на съёмку",
  CALCULATE: "💰 Узнать стоимость",
  SERVICES: "🖼 Виды съёмки",
  PROCESS: "📋 Как всё проходит",
  CONTACTS: "📞 Контакты",
  HELP: "❓ Помощь",
  ADMIN_SITE: "🛠 Управление сайтом",
  ADMIN_ADD: "➕ Добавить фото",
  ADMIN_GALLERY: "🖼 Управлять галереей",
  ADMIN_DRAFTS: "📝 Черновики",
  ADMIN_REFRESH: "🔄 Обновить",
  ADMIN_BACK: "↩️ Админ-меню",
  CANCEL: "❌ Отменить",
  MAIN_MENU: "🏠 Главное меню",
  SHARE_PHONE: "📱 Отправить мой номер",
  SKIP: "⏭ Пропустить",
  KEEP: "⏭ Оставить как есть",
  CLEAR: "🧹 Очистить поле",
});

export function mainReplyKeyboard(options = {}) {
  const rows = [
    [{ text: BUTTONS.NEW_LEAD }, { text: BUTTONS.CALCULATE }],
    [{ text: BUTTONS.SERVICES }, { text: BUTTONS.CONTACTS }],
    [{ text: BUTTONS.PROCESS }, { text: BUTTONS.HELP }],
  ];
  if (options.isAdmin) rows.push([{ text: BUTTONS.ADMIN_SITE }]);
  return {
    keyboard: rows,
    resize_keyboard: true,
    is_persistent: true,
    input_field_placeholder: "Выберите действие",
  };
}

export function mainInlineKeyboard(config, options = {}) {
  const rows = [
    [
      { text: BUTTONS.NEW_LEAD, callback_data: "menu:new" },
      { text: BUTTONS.CALCULATE, callback_data: "menu:calculate" },
    ],
    [
      { text: "🖼 Виды съёмки", callback_data: "menu:services" },
      { text: "📋 Как всё проходит", callback_data: "menu:process" },
    ],
  ];

  const links = [];
  if (config.siteUrl) links.push({ text: "🌐 Открыть сайт", url: config.siteUrl });
  if (config.managerTelegram) {
    links.push({
      text: "💬 Написать менеджеру",
      url: `https://t.me/${config.managerTelegram}`,
    });
  }
  if (links.length) rows.push(links);
  if (options.isAdmin) {
    rows.push([{ text: BUTTONS.ADMIN_SITE, callback_data: "ga:menu" }]);
  }

  return { inline_keyboard: rows };
}

export function adminReplyKeyboard() {
  return {
    keyboard: [
      [{ text: BUTTONS.ADMIN_ADD }, { text: BUTTONS.ADMIN_GALLERY }],
      [{ text: BUTTONS.ADMIN_DRAFTS }, { text: BUTTONS.ADMIN_REFRESH }],
      [{ text: BUTTONS.MAIN_MENU }],
    ],
    resize_keyboard: true,
    is_persistent: true,
    input_field_placeholder: "Управление галереей",
  };
}

export function adminInlineKeyboard() {
  return {
    inline_keyboard: [
      [{ text: BUTTONS.ADMIN_ADD, callback_data: "ga:add" }],
      [
        { text: BUTTONS.ADMIN_GALLERY, callback_data: "ga:list:all" },
        { text: BUTTONS.ADMIN_DRAFTS, callback_data: "ga:list:draft" },
      ],
      [{ text: "🏠 Публичное меню", callback_data: "ga:public" }],
    ],
  };
}

export function adminCancelKeyboard() {
  return {
    keyboard: [
      [{ text: BUTTONS.SKIP }],
      [{ text: BUTTONS.CANCEL }, { text: BUTTONS.ADMIN_BACK }],
    ],
    resize_keyboard: true,
    is_persistent: true,
    input_field_placeholder: "Введите описание или пропустите",
  };
}

export function adminFieldKeyboard(clearAllowed = false) {
  const rows = [[{ text: BUTTONS.KEEP }]];
  if (clearAllowed) rows.push([{ text: BUTTONS.CLEAR }]);
  rows.push([{ text: BUTTONS.ADMIN_BACK }]);
  return {
    keyboard: rows,
    resize_keyboard: true,
    is_persistent: true,
    input_field_placeholder: "Введите новое значение",
  };
}

export function cancelReplyKeyboard() {
  return {
    keyboard: [[{ text: BUTTONS.CANCEL }, { text: BUTTONS.MAIN_MENU }]],
    resize_keyboard: true,
    is_persistent: true,
    input_field_placeholder: "Введите ответ",
  };
}

export function contactReplyKeyboard() {
  return {
    keyboard: [
      [{ text: BUTTONS.SHARE_PHONE, request_contact: true }],
      [{ text: BUTTONS.CANCEL }, { text: BUTTONS.MAIN_MENU }],
    ],
    resize_keyboard: true,
    one_time_keyboard: false,
    input_field_placeholder: "Телефон, email или @username",
  };
}

export function detailsReplyKeyboard() {
  return {
    keyboard: [
      [{ text: BUTTONS.SKIP }],
      [{ text: BUTTONS.CANCEL }, { text: BUTTONS.MAIN_MENU }],
    ],
    resize_keyboard: true,
    one_time_keyboard: false,
    input_field_placeholder: "Опишите задачу или пропустите шаг",
  };
}

export function serviceSelectionKeyboard(services) {
  return {
    inline_keyboard: services.map((service, index) => [
      { text: `🧰 ${service}`, callback_data: `form:service:${index}` },
    ]),
  };
}

export function servicesKeyboard(services) {
  return {
    inline_keyboard: services.map((service, index) => [
      { text: `ℹ️ ${service}`, callback_data: `browse:${index}` },
    ]),
  };
}

export function serviceActionKeyboard(index) {
  return {
    inline_keyboard: [
      [{ text: "📝 Оставить заявку", callback_data: `apply:${index}` }],
      [{ text: "🏠 Быстрые действия", callback_data: "menu:home" }],
    ],
  };
}

export function confirmationInlineKeyboard(config) {
  const rows = [[{ text: "📝 Ещё одна заявка", callback_data: "menu:new" }]];
  if (config.managerTelegram) {
    rows.push([
      {
        text: "💬 Написать менеджеру",
        url: `https://t.me/${config.managerTelegram}`,
      },
    ]);
  }
  return { inline_keyboard: rows };
}
