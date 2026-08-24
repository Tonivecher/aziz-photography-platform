export class TelegramApiError extends Error {
  constructor(method, status, description, retryable = false) {
    super(`Telegram API ${method}: ${status} ${description}`.trim());
    this.name = "TelegramApiError";
    this.method = method;
    this.status = status;
    this.retryable = retryable;
  }
}

function delay(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, milliseconds);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason ?? new Error("Operation aborted"));
      },
      { once: true },
    );
  });
}

function createRequestSignal(externalSignal, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new Error("Telegram API request timed out")),
    timeoutMs,
  );
  const abort = () => controller.abort(externalSignal.reason);
  externalSignal?.addEventListener("abort", abort, { once: true });

  return {
    signal: controller.signal,
    cleanup() {
      clearTimeout(timer);
      externalSignal?.removeEventListener("abort", abort);
    },
  };
}

export class TelegramClient {
  constructor(token, options = {}) {
    this.token = token;
    this.fetch = options.fetchImpl ?? globalThis.fetch;
    this.apiBase = options.apiBase ?? "https://api.telegram.org";
  }

  async call(method, payload = {}, options = {}) {
    const maxRetries = options.maxRetries ?? 2;
    let lastError;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const request = createRequestSignal(options.signal, options.timeoutMs ?? 15_000);

      try {
        const response = await this.fetch(`${this.apiBase}/bot${this.token}/${method}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
          signal: request.signal,
        });
        const data = await response.json().catch(() => ({}));

        if (response.ok && data.ok) return data.result;

        const retryable = response.status === 429 || response.status >= 500;
        const error = new TelegramApiError(
          method,
          data.error_code ?? response.status,
          data.description ?? response.statusText,
          retryable,
        );
        const retryAfter = Number(data.parameters?.retry_after ?? 0);
        if (!retryable || attempt === maxRetries) throw error;

        lastError = error;
        await delay(Math.min(Math.max(retryAfter * 1_000, 500 * 2 ** attempt), 30_000), options.signal);
      } catch (error) {
        if (options.signal?.aborted) throw options.signal.reason ?? error;
        if (error instanceof TelegramApiError) {
          if (!error.retryable || attempt === maxRetries) throw error;
          lastError = error;
        } else {
          lastError = error;
          if (attempt === maxRetries) throw error;
          await delay(Math.min(500 * 2 ** attempt, 5_000), options.signal);
        }
      } finally {
        request.cleanup();
      }
    }

    throw lastError;
  }

  getMe(options) {
    return this.call("getMe", {}, options);
  }

  getWebhookInfo(options) {
    return this.call("getWebhookInfo", {}, options);
  }

  getUpdates(payload, options) {
    const timeout = Number(payload.timeout ?? 25);
    return this.call("getUpdates", payload, {
      ...options,
      maxRetries: 0,
      timeoutMs: (timeout + 10) * 1_000,
    });
  }

  getFile(fileId, options) {
    return this.call("getFile", { file_id: fileId }, options);
  }

  async downloadFile(filePath, options = {}) {
    const maxBytes = options.maxBytes ?? 20 * 1024 * 1024;
    const request = createRequestSignal(options.signal, options.timeoutMs ?? 45_000);

    try {
      const response = await this.fetch(`${this.apiBase}/file/bot${this.token}/${filePath}`, {
        signal: request.signal,
      });
      if (!response.ok || !response.body) {
        throw new TelegramApiError("downloadFile", response.status, "File download failed");
      }

      const declaredSize = Number(response.headers.get("content-length") ?? 0);
      if (declaredSize > maxBytes) {
        throw new TelegramApiError("downloadFile", 413, "File is too large");
      }

      const chunks = [];
      let total = 0;
      for await (const chunk of response.body) {
        total += chunk.length;
        if (total > maxBytes) {
          throw new TelegramApiError("downloadFile", 413, "File is too large");
        }
        chunks.push(Buffer.from(chunk));
      }
      return Buffer.concat(chunks, total);
    } catch (error) {
      if (error instanceof TelegramApiError) throw error;
      if (request.signal.aborted) {
        throw new TelegramApiError("downloadFile", 504, "File download timed out");
      }
      throw new TelegramApiError("downloadFile", 502, "File download failed");
    } finally {
      request.cleanup();
    }
  }

  sendMessage(chatId, text, options = {}) {
    return this.call("sendMessage", { chat_id: chatId, text, ...options });
  }

  sendPhoto(chatId, photo, options = {}) {
    return this.call("sendPhoto", { chat_id: chatId, photo, ...options });
  }

  answerCallbackQuery(callbackQueryId, options = {}) {
    return this.call("answerCallbackQuery", {
      callback_query_id: callbackQueryId,
      ...options,
    });
  }

  editMessageText(chatId, messageId, text, options = {}) {
    return this.call("editMessageText", {
      chat_id: chatId,
      message_id: messageId,
      text,
      ...options,
    });
  }

  setMyCommands(commands, options = {}) {
    return this.call("setMyCommands", { commands, ...options });
  }
}

export async function startPolling({ client, handleUpdate, adminChatId, logger = console }) {
  const me = await client.getMe();
  const webhookInfo = await client.getWebhookInfo();
  if (webhookInfo.url) {
    throw new Error(
      "У бота уже настроен webhook. Удалите его перед запуском long polling или используйте отдельный токен.",
    );
  }

  const publicCommands = [
    { command: "start", description: "Запустить бота" },
    { command: "menu", description: "Открыть главное меню" },
    { command: "help", description: "Показать помощь" },
    { command: "cancel", description: "Отменить текущую заявку" },
  ];
  await client.setMyCommands(publicCommands);
  if (adminChatId && !String(adminChatId).startsWith("-")) {
    await client.setMyCommands(
      [...publicCommands, { command: "admin", description: "Управлять фотогалереей" }],
      { scope: { type: "chat", chat_id: adminChatId } },
    );
  }

  const controller = new AbortController();
  let offset = 0;

  const done = (async () => {
    let failures = 0;
    while (!controller.signal.aborted) {
      try {
        const updates = await client.getUpdates(
          {
            offset,
            timeout: 25,
            allowed_updates: ["message", "callback_query"],
          },
          { signal: controller.signal },
        );

        failures = 0;
        for (const update of updates) {
          try {
            await handleUpdate(update);
          } catch (error) {
            logger.error("Не удалось обработать Telegram update", {
              updateId: update.update_id,
              error: error.message,
            });
          } finally {
            offset = update.update_id + 1;
          }
        }
      } catch (error) {
        if (controller.signal.aborted) break;
        failures += 1;
        logger.error("Ошибка Telegram long polling", { error: error.message, failures });
        await delay(Math.min(1_000 * 2 ** Math.min(failures, 5), 30_000), controller.signal).catch(
          () => {},
        );
      }
    }
  })();

  return {
    me,
    done,
    stop() {
      controller.abort(new Error("Bot is stopping"));
    },
  };
}
