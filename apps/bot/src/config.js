const DEFAULT_SERVICES = [
  "Стрит-съёмка",
  "Индивидуальный портрет",
  "Парная съёмка",
  "Fashion / editorial",
  "Другое",
];

function splitList(value) {
  return String(value ?? "")
    .split("|")
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeHttpUrl(value, fieldName, errors) {
  if (!value) return "";

  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("unsupported protocol");
    }
    return url.toString();
  } catch {
    errors.push(`${fieldName} должен быть корректным http(s)-адресом`);
    return "";
  }
}

function normalizeOrigin(value, errors) {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("unsupported protocol");
    }
    return url.origin;
  } catch {
    errors.push(`Некорректный адрес в SITE_ORIGINS: ${value}`);
    return "";
  }
}

function parsePositiveInteger(value, fallback, name, errors, max = Number.MAX_SAFE_INTEGER) {
  const parsed = Number(value ?? fallback);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) {
    errors.push(`${name} должен быть целым числом от 1 до ${max}`);
    return fallback;
  }
  return parsed;
}

export function loadConfig(env = process.env) {
  const errors = [];
  const botToken = String(env.BOT_TOKEN ?? "").trim();
  const adminChatId = String(env.ADMIN_CHAT_ID ?? "").trim();
  const leadWebhookSecret = String(env.LEAD_WEBHOOK_SECRET ?? "").trim();
  const siteAdminSecret = String(env.SITE_ADMIN_SECRET ?? "").trim();

  if (!/^\d+:[A-Za-z0-9_-]{20,}$/u.test(botToken)) {
    errors.push("BOT_TOKEN отсутствует или имеет неверный формат");
  }
  if (!/^-?\d+$/u.test(adminChatId)) {
    errors.push("ADMIN_CHAT_ID должен быть числовым Telegram chat ID");
  }
  if (leadWebhookSecret.length < 24) {
    errors.push("LEAD_WEBHOOK_SECRET должен содержать минимум 24 символа");
  }
  if (siteAdminSecret.length < 32) {
    errors.push("SITE_ADMIN_SECRET должен содержать минимум 32 символа");
  }

  const managerTelegram = String(env.MANAGER_TELEGRAM ?? "")
    .trim()
    .replace(/^@/u, "");
  if (managerTelegram && !/^[A-Za-z0-9_]{5,32}$/u.test(managerTelegram)) {
    errors.push("MANAGER_TELEGRAM должен быть Telegram username без ссылки");
  }

  const siteUrl = normalizeHttpUrl(String(env.SITE_URL ?? "").trim(), "SITE_URL", errors);
  const siteAdminUrl = normalizeHttpUrl(
    String(env.SITE_ADMIN_URL ?? "http://127.0.0.1:8787/api/internal").trim(),
    "SITE_ADMIN_URL",
    errors,
  ).replace(/\/$/u, "");
  const siteOrigins = splitList(env.SITE_ORIGINS)
    .map((origin) => normalizeOrigin(origin, errors))
    .filter(Boolean);
  const adminUserIds = splitList(env.ADMIN_USER_IDS);
  for (const id of adminUserIds) {
    if (!/^\d+$/u.test(id)) errors.push(`Некорректный Telegram ID в ADMIN_USER_IDS: ${id}`);
  }

  const services = splitList(env.SERVICES);
  const companyName = String(env.COMPANY_NAME ?? "Азиз — фотограф").trim().slice(0, 80);
  const companyPhone = String(env.COMPANY_PHONE ?? "").trim().slice(0, 80);
  const bindHost = String(env.BIND_HOST ?? "127.0.0.1").trim();
  if (!/^[A-Za-z0-9.:[\]-]+$/u.test(bindHost)) {
    errors.push("BIND_HOST содержит недопустимые символы");
  }
  const trustProxyValue = String(env.TRUST_PROXY ?? "false").trim().toLowerCase();
  if (!new Set(["true", "false", "1", "0"]).has(trustProxyValue)) {
    errors.push("TRUST_PROXY должен быть true или false");
  }
  const trustProxy = trustProxyValue === "true" || trustProxyValue === "1";
  const timezone = String(env.BOT_TIMEZONE ?? "Europe/Moscow").trim();
  try {
    new Intl.DateTimeFormat("ru-RU", { timeZone: timezone }).format();
  } catch {
    errors.push("BOT_TIMEZONE содержит неизвестную временную зону");
  }

  const port = parsePositiveInteger(env.PORT, 3000, "PORT", errors, 65_535);
  const rateLimitPerMinute = parsePositiveInteger(
    env.RATE_LIMIT_PER_MINUTE,
    30,
    "RATE_LIMIT_PER_MINUTE",
    errors,
    1_000,
  );
  const maxPhotoBytes = parsePositiveInteger(
    env.MAX_PHOTO_BYTES,
    18 * 1024 * 1024,
    "MAX_PHOTO_BYTES",
    errors,
    20 * 1024 * 1024,
  );

  if (errors.length) throw new Error(`Ошибка конфигурации:\n- ${errors.join("\n- ")}`);

  return Object.freeze({
    botToken,
    adminChatId,
    adminUserIds: Object.freeze(adminUserIds),
    leadWebhookSecret,
    siteAdminSecret,
    siteAdminUrl,
    port,
    bindHost,
    trustProxy,
    companyName: companyName || "Азиз — фотограф",
    companyPhone,
    timezone,
    services: Object.freeze(services.length ? services.slice(0, 12) : DEFAULT_SERVICES),
    siteUrl,
    siteOrigins: Object.freeze([...new Set(siteOrigins)]),
    managerTelegram,
    rateLimitPerMinute,
    maxPhotoBytes,
  });
}
