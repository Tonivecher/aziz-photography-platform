import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Express } from "express";

let app: Express;
let temporaryData = "";

function testHash(password: string) {
  const salt = Buffer.from("aziz-test-salt-1");
  const key = crypto.scryptSync(password, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt:16384:8:1:${salt.toString("base64url")}:${key.toString("base64url")}`;
}

beforeAll(async () => {
  temporaryData = fs.mkdtempSync(path.join(os.tmpdir(), "aziz-site-test-"));
  process.env.NODE_ENV = "test";
  process.env.DATA_DIR = temporaryData;
  process.env.ADMIN_USERNAME = "aziz";
  process.env.ADMIN_PASSWORD_HASH = testHash("correct-horse-battery");
  process.env.TELEGRAM_ADMIN_API_SECRET = "telegram-gallery-test-secret-at-least-32-chars";
  ({ app } = await import("../server/index.js"));
});

afterAll(() => {
  fs.rmSync(temporaryData, { recursive: true, force: true });
});

describe("public site API", () => {
  it("reports healthy with security headers", async () => {
    const response = await request(app).get("/api/health").expect(200);
    expect(response.body).toEqual({ ok: true });
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["content-security-policy"]).toContain("script-src 'self' https://mc.yandex.ru https://yastatic.net");
    expect(response.headers["content-security-policy"]).toContain("frame-ancestors 'self' https://metrika.yandex.ru");
    expect(response.headers["x-frame-options"]).toBeUndefined();
  });

  it("serves the 17-photo editorial portfolio without duplicate selections", async () => {
    const response = await request(app).get("/api/site").expect(200);
    expect(response.body.photos).toHaveLength(17);
    expect(JSON.stringify(response.body)).not.toMatch(/ВДНХ|VDNH/i);
    expect(JSON.stringify(response.body)).not.toMatch(/без длинных брифов|without a long brief/i);
    expect(response.body.photos.map((photo: { id: string }) => photo.id)).not.toContain("rose-walk");
    expect(response.body.photos.map((photo: { id: string }) => photo.id)).not.toContain("look-back");
    expect(response.body.photos.map((photo: { id: string }) => photo.id)).toContain("studio-couple-colour");
    expect(response.body.photos.find((photo: { id: string }) => photo.id === "studio-couple-colour").alt.ru).toContain("студийного портрета");
    expect(response.body.settings.intro_title_ru).toBe("Люди, которых город не успел спрятать");
    expect(response.body.settings.contact_title_ru).toBe("Твоя очередь попасть в кадр.");
    expect(response.body.photos.filter((photo: { description: { ru: string } }) => photo.description.ru).length).toBe(3);
    expect(response.body.settings.instagram).toContain("instagram.com/k9adyrov_");
    expect(response.body.settings.telegram).toBe("https://t.me/k9adyrov");
  });

  it("serves crawl directives and an image sitemap", async () => {
    const robots = await request(app).get("/robots.txt").expect(200);
    expect(robots.headers["content-type"]).toContain("text/plain");
    expect(robots.text).toContain("Disallow: /admin");
    expect(robots.text).toContain("Sitemap: https://aziz.tonivecher.online/sitemap.xml");

    const sitemap = await request(app).get("/sitemap.xml").expect(200);
    expect(sitemap.headers["content-type"]).toContain("application/xml");
    expect(sitemap.text).toContain("<loc>https://aziz.tonivecher.online/</loc>");
    expect(sitemap.text.match(/<image:image>/g)).toHaveLength(17);
    expect(sitemap.text).toContain("<image:caption>Мужчина и женщина в деловых образах");
    expect(sitemap.text).not.toContain("rose-walk-fallback.jpg");

    const llms = await request(app).get("/llms.txt").expect(200);
    expect(llms.text).toContain("индивидуальный студийный портрет");
    expect(llms.text).toContain("парный портрет");
  });

  it("keeps private and missing routes out of search", async () => {
    const admin = await request(app).get("/admin").expect(200);
    expect(admin.headers["x-robots-tag"]).toContain("noindex");

    const missing = await request(app).get("/does-not-exist").expect(404);
    expect(missing.headers["x-robots-tag"]).toContain("noindex");
  });

  it("serves public legal pages", async () => {
    const privacy = await request(app).get("/privacy").expect(200);
    const terms = await request(app).get("/terms").expect(200);
    expect(privacy.headers["content-language"]).toBe("ru");
    expect(terms.headers["content-language"]).toBe("ru");
  });
});

describe("admin authentication and editing", () => {
  it("rejects unauthenticated access", async () => {
    await request(app).get("/api/admin/photos").expect(401);
    await request(app)
      .put("/api/admin/photos/00000000-0000-4000-8000-000000000000")
      .send({})
      .expect(401);
  });

  it("rejects cross-origin mutations", async () => {
    await request(app)
      .post("/api/auth/login")
      .set("Origin", "https://attacker.example")
      .set("Host", "aziz.tonivecher.online")
      .send({ username: "aziz", password: "correct-horse-battery" })
      .expect(403);
  });

  it("logs in and edits a caption", async () => {
    const agent = request.agent(app);
    await agent
      .post("/api/auth/login")
      .send({ username: "aziz", password: "correct-horse-battery" })
      .expect(200);

    const list = await agent.get("/api/admin/photos").expect(200);
    const photo = list.body.photos[0];
    const updated = await agent
      .put(`/api/admin/photos/${photo.id}`)
      .send({
        titleRu: photo.title.ru,
        titleEn: photo.title.en,
        descriptionRu: "Новая подпись без лишних слов.",
        descriptionEn: "A new caption without filler.",
        altRu: photo.alt.ru,
        altEn: photo.alt.en,
        published: true,
        featured: true,
      })
      .expect(200);

    expect(updated.body.photo.description.ru).toBe("Новая подпись без лишних слов.");

    const ids = list.body.photos.map((item: { id: string }) => item.id).reverse();
    const reordered = await agent
      .post("/api/admin/photos/reorder")
      .send({ ids })
      .expect(200);
    expect(reordered.body.photos[0].id).toBe(ids[0]);

    await agent.post("/api/auth/logout").expect(200);
    await agent.get("/api/admin/photos").expect(401);
  });

  it("rate-limits repeated login failures", async () => {
    let lastStatus = 0;
    for (let attempt = 0; attempt < 9; attempt += 1) {
      const response = await request(app)
        .post("/api/auth/login")
        .send({ username: "aziz", password: "wrong-password" });
      lastStatus = response.status;
    }
    expect(lastStatus).toBe(429);
  });
});

describe("Telegram internal gallery API", () => {
  const authorization = "Bearer telegram-gallery-test-secret-at-least-32-chars";

  it("rejects missing and incorrect internal credentials", async () => {
    await request(app).get("/api/internal/photos").expect(401);
    await request(app)
      .get("/api/internal/photos")
      .set("Authorization", "Bearer incorrect-secret-value")
      .expect(401);
  });

  it("uploads, edits, publishes, reorders and deletes one exact draft", async () => {
    const image = await sharp({
      create: {
        width: 64,
        height: 96,
        channels: 3,
        background: { r: 24, g: 32, b: 48 },
      },
    })
      .png()
      .toBuffer();

    const created = await request(app)
      .post("/api/internal/photos")
      .set("Authorization", authorization)
      .field("descriptionRu", "Контрольное описание из Telegram")
      .attach("photo", image, { filename: "telegram-test.png", contentType: "image/png" })
      .expect(201);

    const photo = created.body.photo;
    expect(photo.published).toBe(false);
    expect(photo.description.ru).toBe("Контрольное описание из Telegram");
    expect(photo.title.ru).toBe("Без названия");
    expect(photo.variants.webp).toHaveLength(1);

    const draftPublicList = await request(app).get("/api/site").expect(200);
    expect(draftPublicList.body.photos.map((item: { id: string }) => item.id)).not.toContain(photo.id);

    const published = await request(app)
      .patch(`/api/internal/photos/${photo.id}`)
      .set("Authorization", authorization)
      .send({
        titleRu: "Telegram E2E",
        titleEn: "Telegram E2E",
        descriptionEn: "Telegram gallery verification",
        altRu: "Контрольное изображение Telegram",
        altEn: "Telegram verification image",
        published: true,
        featured: true,
      })
      .expect(200);

    expect(published.body.photo.published).toBe(true);
    expect(published.body.photo.featured).toBe(true);
    expect(published.body.photo.alt.en).toBe("Telegram verification image");

    const publicList = await request(app).get("/api/site").expect(200);
    expect(publicList.body.photos.map((item: { id: string }) => item.id)).toContain(photo.id);

    const internalList = await request(app)
      .get("/api/internal/photos")
      .set("Authorization", authorization)
      .expect(200);
    const ids = internalList.body.photos.map((item: { id: string }) => item.id);
    const moved = [photo.id, ...ids.filter((id: string) => id !== photo.id)];
    const reordered = await request(app)
      .post("/api/internal/photos/reorder")
      .set("Authorization", authorization)
      .send({ ids: moved })
      .expect(200);
    expect(reordered.body.photos[0].id).toBe(photo.id);

    await request(app)
      .post("/api/internal/photos/reorder")
      .set("Authorization", authorization)
      .send({ ids: moved.slice(1) })
      .expect(409);

    await request(app)
      .delete(`/api/internal/photos/${photo.id}`)
      .set("Authorization", authorization)
      .expect(200);
    await request(app)
      .delete(`/api/internal/photos/${photo.id}`)
      .set("Authorization", authorization)
      .expect(404);

    const afterDelete = await request(app).get("/api/site").expect(200);
    expect(afterDelete.body.photos.map((item: { id: string }) => item.id)).not.toContain(photo.id);
    for (const variant of [
      ...photo.variants.avif,
      ...photo.variants.webp,
      { src: photo.variants.fallback },
      { src: photo.variants.thumb },
    ]) {
      expect(fs.existsSync(path.join(temporaryData, variant.src))).toBe(false);
    }
  });

  it("rejects a fake image even with an allowed MIME type", async () => {
    await request(app)
      .post("/api/internal/photos")
      .set("Authorization", authorization)
      .attach("photo", Buffer.from("not an image"), {
        filename: "fake.jpg",
        contentType: "image/jpeg",
      })
      .expect(400);
  });
});
