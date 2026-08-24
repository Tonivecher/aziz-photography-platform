import { createBot } from "./bot.js";
import { loadConfig } from "./config.js";
import { loadDotEnv } from "./env.js";
import { createLeadNotifier } from "./leads.js";
import { close, createLeadServer, listen } from "./server.js";
import { SiteAdminClient } from "./site-admin-client.js";
import { startPolling, TelegramClient } from "./telegram.js";

loadDotEnv();

function createLogger() {
  function write(level, message, context = {}) {
    const record = { level, time: new Date().toISOString(), message, ...context };
    const output = JSON.stringify(record);
    if (level === "error") console.error(output);
    else console.log(output);
  }

  return {
    info: (message, context) => write("info", message, context),
    error: (message, context) => write("error", message, context),
  };
}

async function main() {
  const config = loadConfig();
  const logger = createLogger();
  const client = new TelegramClient(config.botToken);
  const siteClient = new SiteAdminClient({
    baseUrl: config.siteAdminUrl,
    secret: config.siteAdminSecret,
  });
  const notifyLead = createLeadNotifier({ client, config });
  const bot = createBot({ client, config, notifyLead, siteClient, logger });
  const poller = await startPolling({
    client,
    handleUpdate: bot.handleUpdate,
    adminChatId: config.adminChatId,
    logger,
  });
  const state = { botUsername: poller.me.username, polling: true };
  const server = createLeadServer({ config, notifyLead, logger, health: () => state });

  try {
    const address = await listen(server, config.port, config.bindHost);
    logger.info("Telegram bot started", {
      botUsername: poller.me.username,
      host: config.bindHost,
      port: address.port,
    });
  } catch (error) {
    poller.stop();
    throw error;
  }

  let stopping = false;
  const shutdown = async (signal) => {
    if (stopping) return;
    stopping = true;
    state.polling = false;
    logger.info("Stopping service", { signal });
    poller.stop();
    await Promise.allSettled([close(server), poller.done]);
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
  await poller.done;
}

main().catch((error) => {
  console.error(
    JSON.stringify({
      level: "error",
      time: new Date().toISOString(),
      message: "Service failed to start",
      error: error.message,
    }),
  );
  process.exitCode = 1;
});
