import "dotenv/config";
import path from "node:path";

const root = process.cwd();

export const config = {
  port: Number(process.env.PORT || 8787),
  isProduction: process.env.NODE_ENV === "production",
  trustProxy: process.env.TRUST_PROXY === "1",
  adminUsername: process.env.ADMIN_USERNAME || "aziz",
  adminPasswordHash: process.env.ADMIN_PASSWORD_HASH || "",
  telegramAdminApiSecret: process.env.TELEGRAM_ADMIN_API_SECRET || "",
  sessionDays: Math.max(1, Number(process.env.SESSION_DAYS || 14)),
  dataDir: path.resolve(process.env.DATA_DIR || path.join(root, "data")),
  clientDir: path.resolve(root, "dist/client"),
  seedDir: path.resolve(root, "seed-media/generated"),
};

export const mediaDir = path.join(config.dataDir, "media");
export const databasePath = path.join(config.dataDir, "aziz.sqlite");
