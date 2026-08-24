import assert from "node:assert/strict";
import test from "node:test";
import { TelegramApiError, TelegramClient } from "../src/telegram.js";

test("Telegram client does not retry a permanent API error", async () => {
  let calls = 0;
  const token = "0:unit_test_token_not_real_0000";
  const client = new TelegramClient(token, {
    fetchImpl: async () => {
      calls += 1;
      return {
        ok: false,
        status: 401,
        statusText: "Unauthorized",
        async json() {
          return { ok: false, error_code: 401, description: "Unauthorized" };
        },
      };
    },
  });

  await assert.rejects(
    () => client.getMe(),
    (error) => error instanceof TelegramApiError && !error.message.includes(token),
  );
  assert.equal(calls, 1);
});

test("Telegram file download enforces the byte limit", async () => {
  const client = new TelegramClient("0:unit_test_token_not_real_0000", {
    fetchImpl: async () =>
      new Response(Buffer.alloc(2_048), {
        status: 200,
        headers: { "content-length": "2048" },
      }),
  });

  await assert.rejects(
    () => client.downloadFile("photos/test.jpg", { maxBytes: 1_024 }),
    (error) => error instanceof TelegramApiError && error.status === 413,
  );
});
