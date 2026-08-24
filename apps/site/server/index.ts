import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import compression from "compression";
import cookieParser from "cookie-parser";
import express, { type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import multer from "multer";
import { z } from "zod";
import { assertConfigured, createSession, destroySession, hasSession, requireAdmin, verifyPassword } from "./auth.js";
import { config, mediaDir } from "./config.js";
import { requireInternalSecret } from "./internal-auth.js";
import {
  createPhoto,
  deletePhoto,
  listPhotos,
  photoFieldsSchema,
  photoPatchSchema,
  PhotoServiceError,
  reorderPhotos,
  updatePhoto,
} from "./photos.js";
import { applyPortfolioRefresh20260824, defaultSettings, getSettings, seedDatabase, setSettings } from "./seed.js";

assertConfigured();
seedDatabase();
applyPortfolioRefresh20260824();

const app = express();
const publicOrigin = "https://aziz.tonivecher.online";
if (config.trustProxy) app.set("trust proxy", 1);

app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "https://mc.yandex.ru", "https://yastatic.net"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "blob:", "https://mc.yandex.ru", "https://mc.yandex.com"],
        connectSrc: [
          "'self'",
          "https://mc.yandex.ru",
          "https://mc.yandex.com",
          "https://mc.webvisor.com",
          "https://mc.webvisor.org",
          "wss://mc.yandex.ru",
          "wss://mc.yandex.com",
          "wss://mc.webvisor.com",
          "wss://mc.webvisor.org",
        ],
        childSrc: ["blob:", "https://mc.yandex.ru", "https://mc.yandex.com"],
        frameSrc: ["blob:", "https://mc.yandex.ru", "https://mc.yandex.com"],
        objectSrc: ["'none'"],
        frameAncestors: [
          "'self'",
          "https://metrika.yandex.ru",
          "https://analytics.yandex.ru",
          "https://metr.yandex.ru",
          "https://metrica.yandex.ru",
          "https://metrika.ya.ru",
        ],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    crossOriginResourcePolicy: { policy: "same-origin" },
    xFrameOptions: false,
  }),
);
app.use(compression());
app.use(cookieParser());
app.use(express.json({ limit: "128kb" }));
app.use(express.urlencoded({ extended: false, limit: "32kb" }));

app.use(["/api", "/admin"], (_req, res, next) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  next();
});

app.use(
  "/media",
  express.static(mediaDir, {
    immutable: true,
    maxAge: "365d",
    etag: true,
    index: false,
  }),
);

app.use((req, res, next) => {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    next();
    return;
  }
  if (req.path.startsWith("/api/internal/")) {
    next();
    return;
  }
  const origin = req.get("origin");
  const host = req.get("host");
  if (!origin && !config.isProduction) {
    next();
    return;
  }
  if (!origin || !host) {
    res.status(403).json({ error: "Недопустимый источник запроса" });
    return;
  }
  try {
    if (new URL(origin).host !== host) throw new Error("origin mismatch");
  } catch {
    res.status(403).json({ error: "Недопустимый источник запроса" });
    return;
  }
  next();
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Слишком много попыток. Подождите 15 минут." },
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 18 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
    if (allowed.has(file.mimetype)) callback(null, true);
    else callback(new Error("Поддерживаются JPEG, PNG и WebP"));
  },
});

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

app.get("/robots.txt", (_req, res) => {
  res.type("text/plain").send([
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /api/",
    `Sitemap: ${publicOrigin}/sitemap.xml`,
    "",
  ].join("\n"));
});

app.get("/sitemap.xml", (_req, res) => {
  const images = listPhotos(false)
    .map((photo) => {
      const location = escapeXml(`${publicOrigin}${photo.variants.fallback}`);
      const title = escapeXml(photo.title.ru || photo.alt.ru || "Фотография из портфолио Азиза");
      const caption = escapeXml(photo.alt.ru || title);
      return `    <image:image>\n      <image:loc>${location}</image:loc>\n      <image:title>${title}</image:title>\n      <image:caption>${caption}</image:caption>\n    </image:image>`;
    })
    .join("\n");

  res.type("application/xml").send(
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
      `  <url>\n    <loc>${publicOrigin}/</loc>\n${images}\n  </url>\n` +
      `</urlset>\n`,
  );
});

app.get("/llms.txt", (_req, res) => {
  res.type("text/plain").send([
    "# Азиз — стрит-фотограф в Москве",
    "",
    "> Портфолио стрит-фотографии, индивидуальных, парных и editorial-портретов в Москве.",
    "",
    `- Сайт: ${publicOrigin}/`,
    "- Портфолио: https://aziz.tonivecher.online/#portfolio",
    "- Стили: стрит-фотография, индивидуальный студийный портрет, парный портрет, fashion и editorial-портрет",
    "- Связаться: https://t.me/k9adyrov",
    "",
  ].join("\n"));
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/site", (_req, res) => {
  res.json({ settings: getSettings(), photos: listPhotos(false) });
});

app.post("/api/auth/login", loginLimiter, (req, res) => {
  const parsed = z.object({ username: z.string().min(1).max(80), password: z.string().min(1).max(256) }).safeParse(req.body);
  if (!parsed.success || !config.adminPasswordHash) {
    res.status(401).json({ error: "Неверный логин или пароль" });
    return;
  }
  const usernameDigest = (value: string) => crypto.createHash("sha256").update(value).digest();
  const userOk = crypto.timingSafeEqual(usernameDigest(parsed.data.username), usernameDigest(config.adminUsername));
  if (!userOk || !verifyPassword(parsed.data.password, config.adminPasswordHash)) {
    res.status(401).json({ error: "Неверный логин или пароль" });
    return;
  }
  createSession(res);
  res.json({ ok: true });
});

app.post("/api/auth/logout", (req, res) => {
  destroySession(req, res);
  res.json({ ok: true });
});

app.get("/api/admin/session", (req, res) => {
  res.json({ authenticated: hasSession(req) });
});

app.get("/api/admin/photos", requireAdmin, (_req, res) => {
  res.json({ photos: listPhotos(true) });
});

app.get("/api/admin/settings", requireAdmin, (_req, res) => {
  res.json({ settings: getSettings() });
});

const reorderSchema = z.object({
  ids: z.array(z.string().min(1).max(120)).min(1).max(500),
});

function parseUploadFields(body: Record<string, unknown>, published: boolean) {
  return photoFieldsSchema.safeParse({
    titleRu: body.titleRu || "Без названия",
    titleEn: body.titleEn || "Untitled",
    descriptionRu: body.descriptionRu || "",
    descriptionEn: body.descriptionEn || "",
    altRu: body.altRu || "Фотография из портфолио Азиза",
    altEn: body.altEn || "Photograph from Aziz's portfolio",
    published,
    featured: body.featured === "true",
  });
}

const internalPhotoLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Слишком много внутренних запросов" },
});

app.use(
  "/api/internal/photos",
  internalPhotoLimiter,
  requireInternalSecret,
  (req, res, next) => {
    const startedAt = Date.now();
    res.on("finish", () => {
      console.info(JSON.stringify({
        scope: "telegram-gallery-admin",
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: Date.now() - startedAt,
      }));
    });
    next();
  },
);

app.get("/api/internal/photos", (_req, res) => {
  res.json({ photos: listPhotos(true) });
});

app.post("/api/internal/photos", upload.single("photo"), async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "Выберите фотографию" });
      return;
    }
    const parsed = parseUploadFields(req.body, false);
    if (!parsed.success) {
      res.status(400).json({ error: "Проверьте подписи и описание" });
      return;
    }
    const photo = await createPhoto(req.file, parsed.data);
    res.status(201).json({ photo });
  } catch (error) {
    next(error);
  }
});

app.patch("/api/internal/photos/:id", (req, res, next) => {
  try {
    const parsed = photoPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Проверьте изменения фотографии" });
      return;
    }
    res.json({ photo: updatePhoto(String(req.params.id), parsed.data) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/internal/photos/reorder", (req, res, next) => {
  try {
    const parsed = reorderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Некорректный порядок" });
      return;
    }
    res.json({ photos: reorderPhotos(parsed.data.ids) });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/internal/photos/:id", (req, res, next) => {
  try {
    deletePhoto(String(req.params.id));
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.post("/api/admin/photos", requireAdmin, upload.single("photo"), async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "Выберите фотографию" });
      return;
    }
    const parsed = parseUploadFields(req.body, req.body.published !== "false");
    if (!parsed.success) {
      res.status(400).json({ error: "Проверьте подписи и описание" });
      return;
    }
    res.status(201).json({ photo: await createPhoto(req.file, parsed.data) });
  } catch (error) {
    next(error);
  }
});

app.put("/api/admin/photos/:id", requireAdmin, (req, res, next) => {
  try {
    const parsed = photoFieldsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Проверьте подписи и описание" });
      return;
    }
    res.json({ photo: updatePhoto(String(req.params.id), parsed.data) });
  } catch (error) {
    next(error);
  }
});

app.post("/api/admin/photos/reorder", requireAdmin, (req, res, next) => {
  try {
    const parsed = reorderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Некорректный порядок" });
      return;
    }
    res.json({ photos: reorderPhotos(parsed.data.ids) });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/admin/photos/:id", requireAdmin, (req, res, next) => {
  try {
    deletePhoto(String(req.params.id));
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.put("/api/admin/settings", requireAdmin, (req, res) => {
  const allowedKeys = Object.keys(defaultSettings);
  const schema = z.object(Object.fromEntries(allowedKeys.map((key) => [key, z.string().max(1200)])) as Record<string, z.ZodString>);
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Проверьте текстовые поля" });
    return;
  }
  res.json({ settings: setSettings(parsed.data) });
});

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Маршрут не найден" });
});

app.use((error: unknown, _req: Request, res: Response, _next: unknown) => {
  if (error instanceof PhotoServiceError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  const message = error instanceof Error ? error.message : "Неизвестная ошибка";
  console.error(message);
  res.status(400).json({ error: config.isProduction ? "Не удалось выполнить запрос" : message });
});

if (fs.existsSync(config.clientDir)) {
  app.use(express.static(config.clientDir, { maxAge: "1h", etag: true, index: false }));
  const serveClient = (_req: Request, res: Response) => {
    res.setHeader("Content-Language", "ru");
    res.sendFile(path.join(config.clientDir, "index.html"));
  };
  app.get("/", serveClient);
  app.get("/privacy", serveClient);
  app.get("/terms", serveClient);
  app.get("/admin", serveClient);
  app.get("/admin/*splat", serveClient);
  app.get("*splat", (_req, res) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.status(404).type("html").send("<!doctype html><html lang=\"ru\"><head><meta charset=\"utf-8\"><meta name=\"robots\" content=\"noindex, nofollow\"><title>Страница не найдена</title></head><body><main><h1>Страница не найдена</h1><p><a href=\"/\">Вернуться на главную</a></p></main></body></html>");
  });
}

export { app };

const isDirect = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirect) {
  app.listen(config.port, "127.0.0.1", () => {
    console.log(`Aziz Photography listening on http://127.0.0.1:${config.port}`);
  });
}
