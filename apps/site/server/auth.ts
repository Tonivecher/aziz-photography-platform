import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { config } from "./config.js";
import { cleanupExpiredSessions, db } from "./db.js";

const COOKIE_NAME = "aziz_session";
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;

function scrypt(password: string, salt: Buffer, keyLength = 64) {
  return crypto.scryptSync(password, salt, keyLength, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: 64 * 1024 * 1024,
  });
}

export function createPasswordHash(password: string) {
  const salt = crypto.randomBytes(16);
  const key = scrypt(password, salt);
  return `scrypt:${SCRYPT_N}:${SCRYPT_R}:${SCRYPT_P}:${salt.toString("base64url")}:${key.toString("base64url")}`;
}

export function verifyPassword(password: string, encoded: string) {
  const [kind, n, r, p, saltText, keyText] = encoded.split(":");
  if (kind !== "scrypt" || !saltText || !keyText) return false;
  if (Number(n) !== SCRYPT_N || Number(r) !== SCRYPT_R || Number(p) !== SCRYPT_P) return false;
  const actual = scrypt(password, Buffer.from(saltText, "base64url"));
  const expected = Buffer.from(keyText, "base64url");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function createSession(res: Response) {
  cleanupExpiredSessions();
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + config.sessionDays * 24 * 60 * 60 * 1000;
  db.prepare("INSERT INTO sessions (token_hash, expires_at, created_at) VALUES (?, ?, ?)").run(
    hashToken(token),
    expiresAt,
    Date.now(),
  );
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: "lax",
    maxAge: config.sessionDays * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

export function destroySession(req: Request, res: Response) {
  const token = req.cookies?.[COOKIE_NAME];
  if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
  res.clearCookie(COOKIE_NAME, { path: "/" });
}

export function hasSession(req: Request) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token || typeof token !== "string") return false;
  const row = db
    .prepare("SELECT expires_at FROM sessions WHERE token_hash = ?")
    .get(hashToken(token)) as { expires_at: number } | undefined;
  if (!row || row.expires_at <= Date.now()) return false;
  return true;
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!hasSession(req)) {
    res.status(401).json({ error: "Требуется вход" });
    return;
  }
  next();
}

export function assertConfigured() {
  if (config.isProduction && !config.adminPasswordHash) {
    throw new Error("ADMIN_PASSWORD_HASH is required in production");
  }
  if (config.isProduction && config.telegramAdminApiSecret.length < 32) {
    throw new Error("TELEGRAM_ADMIN_API_SECRET must contain at least 32 characters in production");
  }
}
