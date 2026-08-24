import { loadConfig } from "../src/config.js";
import { loadDotEnv } from "../src/env.js";

loadDotEnv(process.argv[2] ?? ".env");
const config = loadConfig();
const host = config.bindHost === "0.0.0.0" || config.bindHost === "::" ? "127.0.0.1" : config.bindHost;

const response = await fetch(`http://${host}:${config.port}/api/leads`, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    authorization: `Bearer ${config.leadWebhookSecret}`,
  },
  body: JSON.stringify({
    name: "Тестовая заявка",
    contact: config.managerTelegram ? `@${config.managerTelegram}` : "Контрольный контакт",
    service: "Проверка Telegram-бота",
    message: "Контрольная заявка после запуска сервиса. Нажмите статусную кнопку для проверки.",
    requestType: "Техническая проверка",
    source: "Production smoke test",
    pageUrl: config.siteUrl,
    consent: true,
  }),
});

const result = await response.json().catch(() => ({ ok: false, error: "Некорректный ответ API" }));
if (!response.ok) {
  console.error(JSON.stringify({ status: response.status, ...result }));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify({ status: response.status, ...result }));
}
