import fs from "node:fs";
import Database from "better-sqlite3";
import { config, databasePath, mediaDir } from "./config.js";

fs.mkdirSync(config.dataDir, { recursive: true, mode: 0o750 });
fs.mkdirSync(mediaDir, { recursive: true, mode: 0o750 });

export const db = new Database(databasePath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");

db.exec(`
  CREATE TABLE IF NOT EXISTS photos (
    id TEXT PRIMARY KEY,
    original_name TEXT NOT NULL,
    variants_json TEXT NOT NULL,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    title_ru TEXT NOT NULL DEFAULT '',
    title_en TEXT NOT NULL DEFAULT '',
    description_ru TEXT NOT NULL DEFAULT '',
    description_en TEXT NOT NULL DEFAULT '',
    alt_ru TEXT NOT NULL DEFAULT '',
    alt_en TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 1,
    featured INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_photos_order ON photos(published, sort_order);

  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_migrations (
    id TEXT PRIMARY KEY,
    applied_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);
`);

export type PhotoRow = {
  id: string;
  original_name: string;
  variants_json: string;
  width: number;
  height: number;
  title_ru: string;
  title_en: string;
  description_ru: string;
  description_en: string;
  alt_ru: string;
  alt_en: string;
  sort_order: number;
  published: number;
  featured: number;
  created_at: number;
};

export function cleanupExpiredSessions() {
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
}
