import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../src/config.js";

const validEnv = {
  BOT_TOKEN: "0:unit_test_token_not_real_0000",
  ADMIN_CHAT_ID: "123456789",
  LEAD_WEBHOOK_SECRET: "a-very-long-and-random-test-secret",
  SITE_ADMIN_SECRET: "a-separate-gallery-admin-test-secret-value",
};

test("loadConfig builds safe defaults", () => {
  const config = loadConfig(validEnv);

  assert.equal(config.port, 3000);
  assert.equal(config.bindHost, "127.0.0.1");
  assert.equal(config.trustProxy, false);
  assert.equal(config.companyName, "Азиз — фотограф");
  assert.equal(config.siteAdminUrl, "http://127.0.0.1:8787/api/internal");
  assert.equal(config.maxPhotoBytes, 18 * 1024 * 1024);
  assert.equal(config.timezone, "Europe/Moscow");
  assert.deepEqual(config.services, [
    "Стрит-съёмка",
    "Индивидуальный портрет",
    "Парная съёмка",
    "Fashion / editorial",
    "Другое",
  ]);
});

test("loadConfig normalizes origins and lists", () => {
  const config = loadConfig({
    ...validEnv,
    SITE_ORIGINS: "https://example.ru/path|https://example.ru",
    SERVICES: "Монтаж|Ремонт",
    ADMIN_USER_IDS: "111|222",
  });

  assert.deepEqual(config.siteOrigins, ["https://example.ru"]);
  assert.deepEqual(config.services, ["Монтаж", "Ремонт"]);
  assert.deepEqual(config.adminUserIds, ["111", "222"]);
});

test("loadConfig rejects missing secrets", () => {
  assert.throws(() => loadConfig({}), /BOT_TOKEN[\s\S]*ADMIN_CHAT_ID[\s\S]*LEAD_WEBHOOK_SECRET/u);
});

test("loadConfig rejects an invalid port", () => {
  assert.throws(() => loadConfig({ ...validEnv, PORT: "70000" }), /PORT/u);
});
