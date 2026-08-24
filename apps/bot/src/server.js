import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { LeadValidationError, normalizeWebsiteLead } from "./leads.js";

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(response, status, body, headers = {}) {
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload),
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "no-referrer",
    ...headers,
  });
  response.end(payload);
}

function getSecret(request) {
  const authorization = String(request.headers.authorization ?? "");
  if (authorization.startsWith("Bearer ")) return authorization.slice(7).trim();
  return String(request.headers["x-lead-secret"] ?? "").trim();
}

function secretsMatch(actual, expected) {
  const actualBuffer = Buffer.from(actual);
  const expectedBuffer = Buffer.from(expected);
  return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
}

async function readJson(request, maxBytes = 32 * 1_024) {
  const contentType = String(request.headers["content-type"] ?? "").toLowerCase();
  if (!contentType.startsWith("application/json")) {
    throw new HttpError(415, "Ожидается Content-Type: application/json");
  }

  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) throw new HttpError(413, "Тело запроса слишком большое");
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "Некорректный JSON");
  }
}

function requestIp(request, trustProxy) {
  const forwarded = trustProxy
    ? String(request.headers["x-forwarded-for"] ?? "").split(",")[0].trim()
    : "";
  return forwarded || request.socket.remoteAddress || "unknown";
}

function createRateLimiter(limit) {
  const buckets = new Map();
  const windowMs = 60_000;

  return function check(ip, now = Date.now()) {
    const current = buckets.get(ip);
    if (!current || current.resetAt <= now) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      return true;
    }
    current.count += 1;
    return current.count <= limit;
  };
}

function corsHeaders(request, config) {
  const origin = String(request.headers.origin ?? "");
  if (!origin) return {};
  if (!config.siteOrigins.includes(origin)) throw new HttpError(403, "Origin не разрешён");

  return {
    "access-control-allow-origin": origin,
    vary: "Origin",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "Authorization, Content-Type, X-Lead-Secret",
    "access-control-max-age": "600",
  };
}

export function createLeadServer({ config, notifyLead, logger = console, health = () => ({}) }) {
  const checkRateLimit = createRateLimiter(config.rateLimitPerMinute);

  return createServer(async (request, response) => {
    const requestUrl = new URL(request.url, "http://localhost");
    let cors = {};

    try {
      if (request.method === "GET" && requestUrl.pathname === "/health") {
        sendJson(response, 200, { ok: true, service: "telegram-leads-bot", ...health() });
        return;
      }

      if (requestUrl.pathname !== "/api/leads") {
        sendJson(response, 404, { ok: false, error: "Маршрут не найден" });
        return;
      }

      cors = corsHeaders(request, config);
      if (request.method === "OPTIONS") {
        response.writeHead(204, cors);
        response.end();
        return;
      }
      if (request.method !== "POST") {
        sendJson(response, 405, { ok: false, error: "Метод не поддерживается" }, {
          allow: "POST, OPTIONS",
          ...cors,
        });
        return;
      }

      if (!checkRateLimit(requestIp(request, config.trustProxy))) {
        throw new HttpError(429, "Слишком много запросов. Повторите позже.");
      }
      if (!secretsMatch(getSecret(request), config.leadWebhookSecret)) {
        throw new HttpError(401, "Неверный ключ доступа");
      }

      const payload = await readJson(request);
      const lead = normalizeWebsiteLead(payload);
      await notifyLead(lead);
      logger.info("Заявка с сайта отправлена в Telegram", { leadId: lead.id, source: lead.source });
      sendJson(response, 202, { ok: true, leadId: lead.id }, cors);
    } catch (error) {
      if (error instanceof LeadValidationError) {
        sendJson(response, 422, { ok: false, error: error.message, fields: error.fields }, cors);
        return;
      }
      if (error instanceof HttpError) {
        sendJson(response, error.status, { ok: false, error: error.message }, cors);
        return;
      }

      logger.error("Ошибка при приёме заявки с сайта", { error: error.message });
      sendJson(response, 502, { ok: false, error: "Не удалось передать заявку в Telegram" }, cors);
    }
  });
}

export function listen(server, port, host = "0.0.0.0") {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolve(server.address());
    });
  });
}

export function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}
