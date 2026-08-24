import assert from "node:assert/strict";
import test from "node:test";
import { SiteAdminApiError, SiteAdminClient } from "../src/site-admin-client.js";

test("site admin client authenticates and uploads multipart data", async () => {
  const requests = [];
  const client = new SiteAdminClient({
    baseUrl: "http://127.0.0.1:8787/api/internal/",
    secret: "internal-test-secret",
    fetchImpl: async (url, options) => {
      requests.push({ url, options });
      return new Response(
        JSON.stringify({
          photo: { id: "photo-1", published: false },
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      );
    },
  });

  const photo = await client.uploadPhoto({
    buffer: Buffer.from("image"),
    fileName: "test.jpg",
    mimeType: "image/jpeg",
    fields: { descriptionRu: "Описание" },
  });

  assert.equal(photo.id, "photo-1");
  assert.equal(requests[0].url, "http://127.0.0.1:8787/api/internal/photos");
  assert.equal(requests[0].options.headers.authorization, "Bearer internal-test-secret");
  assert.ok(requests[0].options.body instanceof FormData);
  assert.equal(requests[0].options.body.get("descriptionRu"), "Описание");
});

test("site admin client never exposes its secret in network errors", async () => {
  const secret = "do-not-leak-this-gallery-secret";
  const client = new SiteAdminClient({
    baseUrl: "http://127.0.0.1:8787/api/internal",
    secret,
    fetchImpl: async () => {
      throw new Error(`fetch failed with ${secret}`);
    },
  });

  await assert.rejects(
    () => client.listPhotos(),
    (error) => error instanceof SiteAdminApiError && !error.message.includes(secret),
  );
});
