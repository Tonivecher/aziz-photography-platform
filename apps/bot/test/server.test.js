import assert from "node:assert/strict";
import test from "node:test";
import { close, createLeadServer, listen } from "../src/server.js";

const config = {
  leadWebhookSecret: "a-very-long-and-random-test-secret",
  siteOrigins: ["https://example.ru"],
  rateLimitPerMinute: 30,
};

async function withServer(notifyLead, run) {
  const server = createLeadServer({
    config,
    notifyLead,
    logger: { info() {}, error() {} },
    health: () => ({ polling: true }),
  });
  const address = await listen(server, 0, "127.0.0.1");
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await close(server);
  }
}

test("health endpoint does not expose secrets", async () => {
  await withServer(async () => {}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body, {
      ok: true,
      service: "telegram-leads-bot",
      polling: true,
    });
    assert.doesNotMatch(JSON.stringify(body), /test-secret/u);
  });
});

test("lead endpoint requires authentication", async () => {
  await withServer(async () => {}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/leads`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Иван", phone: "+79990000000" }),
    });

    assert.equal(response.status, 401);
  });
});

test("valid website lead returns 202 and reaches notifier", async () => {
  const leads = [];
  await withServer(async (lead) => leads.push(lead), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/leads`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.leadWebhookSecret}`,
      },
      body: JSON.stringify({
        name: "Иван",
        phone: "+79990000000",
        service: "Консультация",
      }),
    });
    const body = await response.json();

    assert.equal(response.status, 202);
    assert.equal(body.ok, true);
    assert.match(body.leadId, /^[a-z0-9]+-[a-f0-9]{6}$/u);
    assert.equal(leads.length, 1);
  });
});

test("browser origin is checked", async () => {
  await withServer(async () => {}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/leads`, {
      method: "OPTIONS",
      headers: { origin: "https://attacker.example" },
    });

    assert.equal(response.status, 403);
  });
});

test("validation errors keep CORS headers", async () => {
  await withServer(async () => {}, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/leads`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.leadWebhookSecret}`,
        origin: "https://example.ru",
      },
      body: JSON.stringify({ name: "Иван" }),
    });

    assert.equal(response.status, 422);
    assert.equal(response.headers.get("access-control-allow-origin"), "https://example.ru");
  });
});
