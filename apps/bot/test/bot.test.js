import assert from "node:assert/strict";
import test from "node:test";
import { createBot } from "../src/bot.js";
import { BUTTONS } from "../src/keyboards.js";

function createFakeClient() {
  const calls = [];
  return {
    calls,
    async sendMessage(...args) {
      calls.push(["sendMessage", ...args]);
    },
    async answerCallbackQuery(...args) {
      calls.push(["answerCallbackQuery", ...args]);
    },
    async editMessageText(...args) {
      calls.push(["editMessageText", ...args]);
    },
  };
}

function message(text, overrides = {}) {
  return {
    update_id: Math.floor(Math.random() * 10_000),
    message: {
      message_id: 1,
      text,
      chat: { id: 100, type: "private" },
      from: { id: 100, is_bot: false, first_name: "Иван", username: "ivan_test" },
      ...overrides,
    },
  };
}

const config = {
  adminChatId: "100",
  adminUserIds: [],
  companyName: "Тест",
  companyPhone: "+79990000000",
  managerTelegram: "manager_test",
  siteUrl: "https://example.ru/",
  services: ["Консультация", "Другое"],
  timezone: "Europe/Moscow",
};

test("start shows both reply and inline keyboards", async () => {
  const client = createFakeClient();
  const bot = createBot({ client, config, notifyLead: async () => {} });

  await bot.handleUpdate(message("/start"));

  assert.equal(client.calls.length, 2);
  assert.ok(client.calls[0][3].reply_markup.keyboard);
  assert.ok(client.calls[1][3].reply_markup.inline_keyboard);
});

test("website deep link starts booking immediately and preserves its source", async () => {
  const client = createFakeClient();
  const leads = [];
  const bot = createBot({
    client,
    config,
    notifyLead: async (lead) => leads.push(lead),
  });

  await bot.handleUpdate(message("/start site_hero"));

  assert.equal(client.calls.length, 2);
  assert.match(client.calls[0][2], /короткую заявку на фотосъёмку/u);
  assert.match(client.calls[1][2], /Шаг 1 из 4/u);
  assert.equal(bot.sessions.get("100").draft.source, "Сайт / первый экран");

  await bot.handleUpdate(message("Иван"));
  await bot.handleUpdate(message("+7 999 123-45-67"));
  await bot.handleUpdate(message("Консультация"));
  await bot.handleUpdate(message(BUTTONS.SKIP));

  assert.equal(leads.length, 1);
  assert.equal(leads[0].source, "Сайт / первый экран");
});

test("unknown deep-link payload falls back to the public menu", async () => {
  const client = createFakeClient();
  const bot = createBot({ client, config, notifyLead: async () => {} });

  await bot.handleUpdate(message("/start unknown_campaign"));

  assert.equal(client.calls.length, 2);
  assert.ok(client.calls[0][3].reply_markup.keyboard);
  assert.equal(bot.sessions.size, 0);
});

test("bot completes a native Telegram lead", async () => {
  const client = createFakeClient();
  const leads = [];
  const bot = createBot({
    client,
    config,
    notifyLead: async (lead) => leads.push(lead),
  });

  await bot.handleUpdate(message(BUTTONS.NEW_LEAD));
  await bot.handleUpdate(message("Иван"));
  await bot.handleUpdate(message("+7 999 123-45-67"));
  await bot.handleUpdate(message("Консультация"));
  await bot.handleUpdate(message(BUTTONS.SKIP));

  assert.equal(leads.length, 1);
  assert.equal(leads[0].name, "Иван");
  assert.equal(leads[0].service, "Консультация");
  assert.equal(bot.sessions.size, 0);
});

test("only configured admin can change lead status", async () => {
  const client = createFakeClient();
  const bot = createBot({ client, config, notifyLead: async () => {} });

  await bot.handleUpdate({
    callback_query: {
      id: "callback-1",
      data: "lead:work:abc-123",
      from: { id: 999, first_name: "Чужой" },
      message: {
        message_id: 10,
        text: "Новая заявка\n\nСтатус: Новая",
        chat: { id: 100, type: "private" },
      },
    },
  });

  assert.equal(client.calls[0][0], "answerCallbackQuery");
  assert.equal(client.calls[0][2].show_alert, true);
  assert.equal(client.calls.some(([method]) => method === "editMessageText"), false);
});
