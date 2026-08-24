import assert from "node:assert/strict";
import test from "node:test";
import {
  adminLeadKeyboard,
  formatLeadMessage,
  normalizeTelegramLead,
  normalizeWebsiteLead,
} from "../src/leads.js";

test("normalizeWebsiteLead accepts common site fields", () => {
  const lead = normalizeWebsiteLead(
    {
      name: "  Иван  ",
      phone: "+7 999 123-45-67",
      service: "Консультация",
      message: "Нужен расчёт",
      source: "Главная форма",
      pageUrl: "https://example.ru/contact",
      consent: true,
    },
    1_700_000_000_000,
  );

  assert.equal(lead.name, "Иван");
  assert.equal(lead.contact, "+7 999 123-45-67");
  assert.equal(lead.channel, "website");
  assert.equal(lead.consent, true);
});

test("normalizeWebsiteLead rejects a lead without contact", () => {
  assert.throws(
    () => normalizeWebsiteLead({ name: "Иван" }),
    (error) => error.fields.includes("contact, phone, email или telegram"),
  );
});

test("formatLeadMessage escapes Telegram HTML", () => {
  const lead = normalizeWebsiteLead(
    { name: "<Иван>", phone: "+79990000000", message: "A&B" },
    1_700_000_000_000,
  );
  const message = formatLeadMessage(lead);

  assert.match(message, /&lt;Иван&gt;/u);
  assert.match(message, /A&amp;B/u);
  assert.doesNotMatch(message, /<Иван>/u);
});

test("Telegram lead includes a profile action", () => {
  const lead = normalizeTelegramLead(
    { name: "Анна", contact: "+79990000000", service: "Другое" },
    { id: 42, first_name: "Анна", username: "anna_test" },
    1_700_000_000_000,
  );
  const keyboard = adminLeadKeyboard(lead);

  assert.equal(keyboard.inline_keyboard[0][0].url, "https://t.me/anna_test");
  assert.ok(keyboard.inline_keyboard.flat().every((button) => button.text.includes(" ")));
});

test("Telegram lead keeps a safe booking source", () => {
  const lead = normalizeTelegramLead(
    {
      name: "Анна",
      contact: "+79990000000",
      service: "Другое",
      source: "Сайт / контактный блок",
    },
    { id: 42, first_name: "Анна", username: "anna_test" },
    1_700_000_000_000,
  );

  assert.equal(lead.source, "Сайт / контактный блок");
});
