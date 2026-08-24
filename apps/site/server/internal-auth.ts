import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { config } from "./config.js";

function digest(value: string) {
  return crypto.createHash("sha256").update(value).digest();
}

export function requireInternalSecret(req: Request, res: Response, next: NextFunction) {
  const authorization = req.get("authorization") || "";
  const presented = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  const expected = config.telegramAdminApiSecret;
  const allowed =
    Boolean(expected) && crypto.timingSafeEqual(digest(presented), digest(expected));

  if (!allowed) {
    res.status(401).json({ error: "Недействительный внутренний доступ" });
    return;
  }
  next();
}
