import fs from "node:fs";
import path from "node:path";
import { config, mediaDir } from "./config.js";
import { db } from "./db.js";
import type { ImageVariants } from "./images.js";

type SeedPhoto = {
  id: string;
  originalName: string;
  variants: ImageVariants;
  width: number;
  height: number;
  titleRu: string;
  titleEn: string;
  descriptionRu: string;
  descriptionEn: string;
  altRu: string;
  altEn: string;
  order: number;
  featured: boolean;
};

type SeedManifest = {
  photos: SeedPhoto[];
};

export const defaultSettings = {
  instagram: "https://www.instagram.com/k9adyrov_?igsi=MTdqazhmMzVvMmtmbg%3D%3D&utm_source=qr",
  telegram: "https://t.me/k9adyrov",
  hero_eyebrow_ru: "Стрит-фотограф / Москва",
  hero_eyebrow_en: "Street photographer / Moscow",
  hero_title_ru: "АЗИЗ",
  hero_title_en: "AZIZ",
  hero_line_ru: "Город не позирует. Я успеваю снять.",
  hero_line_en: "The city doesn't pose. I catch the moment.",
  intro_title_ru: "Люди, которых город не успел спрятать",
  intro_title_en: "People the city did not hide in time",
  intro_body_ru: "Я снимаю в тот момент, когда человек перестаёт следить за камерой. Свет фар, снег, быстрый взгляд. Я успеваю нажать на кнопку.",
  intro_body_en: "I photograph the moment people stop watching the camera. Headlights, snow, a passing glance. I press the shutter before the moment is gone.",
  about_title_ru: "Меня зовут Азиз",
  about_title_en: "My name is Aziz",
  about_body_ru: "Я работаю в Москве и снимаю улицу между постановочными кадрами: быструю и живую. Мне важны характер человека и воздух вокруг него, вывески и свет машин.",
  about_body_en: "I work in Moscow and photograph the street between staged moments. I look for character, signs, and headlights around the person in front of me.",
  contact_title_ru: "Твоя очередь попасть в кадр.",
  contact_title_en: "Your turn to step into the frame.",
  contact_body_ru: "Напишите Азизу. Выберем место и время.",
  contact_body_en: "Message Aziz. We will choose a place and time.",
};

export function getSettings() {
  const rows = db.prepare("SELECT key, value FROM site_settings").all() as Array<{ key: string; value: string }>;
  return { ...defaultSettings, ...Object.fromEntries(rows.map((row) => [row.key, row.value])) };
}

export function setSettings(values: Record<string, string>) {
  const allowed = new Set(Object.keys(defaultSettings));
  const statement = db.prepare(`
    INSERT INTO site_settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);
  const transaction = db.transaction(() => {
    for (const [key, value] of Object.entries(values)) {
      if (allowed.has(key)) statement.run(key, value.trim());
    }
  });
  transaction();
  return getSettings();
}

function copySeedFiles() {
  if (!fs.existsSync(config.seedDir)) return;
  for (const name of fs.readdirSync(config.seedDir)) {
    if (name === "manifest.json") continue;
    const destination = path.join(mediaDir, name);
    if (!fs.existsSync(destination)) fs.copyFileSync(path.join(config.seedDir, name), destination);
  }
}

export function seedDatabase() {
  const count = db.prepare("SELECT COUNT(*) AS count FROM photos").get() as { count: number };
  if (count.count > 0) return;
  const manifestPath = path.join(config.seedDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) return;

  copySeedFiles();
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as SeedManifest;
  const insert = db.prepare(`
    INSERT INTO photos (
      id, original_name, variants_json, width, height,
      title_ru, title_en, description_ru, description_en,
      alt_ru, alt_en, sort_order, published, featured, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);
  const transaction = db.transaction(() => {
    for (const photo of manifest.photos) {
      insert.run(
        photo.id,
        photo.originalName,
        JSON.stringify(photo.variants),
        photo.width,
        photo.height,
        photo.titleRu,
        photo.titleEn,
        photo.descriptionRu,
        photo.descriptionEn,
        photo.altRu,
        photo.altEn,
        photo.order,
        photo.featured ? 1 : 0,
        Date.now(),
      );
    }
  });
  transaction();
}

export function applyPortfolioRefresh20260824() {
  const migrationId = "2026-08-24-editorial-gallery";
  const applied = db.prepare("SELECT 1 FROM app_migrations WHERE id = ?").get(migrationId);
  if (applied) return;

  const manifestPath = path.join(config.seedDir, "manifest.json");
  if (!fs.existsSync(manifestPath)) throw new Error("Не найден манифест обновлённого портфолио");

  copySeedFiles();
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as SeedManifest;
  const upsert = db.prepare(`
    INSERT INTO photos (
      id, original_name, variants_json, width, height,
      title_ru, title_en, description_ru, description_en,
      alt_ru, alt_en, sort_order, published, featured, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      original_name = excluded.original_name,
      variants_json = excluded.variants_json,
      width = excluded.width,
      height = excluded.height,
      title_ru = excluded.title_ru,
      title_en = excluded.title_en,
      description_ru = excluded.description_ru,
      description_en = excluded.description_en,
      alt_ru = excluded.alt_ru,
      alt_en = excluded.alt_en,
      sort_order = excluded.sort_order,
      published = 1,
      featured = excluded.featured
  `);

  db.transaction(() => {
    for (const photo of manifest.photos) {
      upsert.run(
        photo.id,
        photo.originalName,
        JSON.stringify(photo.variants),
        photo.width,
        photo.height,
        photo.titleRu,
        photo.titleEn,
        photo.descriptionRu,
        photo.descriptionEn,
        photo.altRu,
        photo.altEn,
        photo.order,
        photo.featured ? 1 : 0,
        Date.now(),
      );
    }
    db.prepare("DELETE FROM photos WHERE id IN ('rose-walk', 'look-back')").run();
    db.prepare("INSERT INTO app_migrations (id, applied_at) VALUES (?, ?)").run(migrationId, Date.now());
  })();
}
