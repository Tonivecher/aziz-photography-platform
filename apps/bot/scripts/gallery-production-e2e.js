import fs from "node:fs";

import { loadConfig } from "../src/config.js";
import { loadDotEnv } from "../src/env.js";
import { createGalleryAdmin } from "../src/gallery-admin.js";
import { SiteAdminClient } from "../src/site-admin-client.js";
import { TelegramClient } from "../src/telegram.js";

const phase = process.argv[2];
const envFile = process.argv[3] ?? ".env";
const stateFile = process.argv[4] ?? "/tmp/aziz-gallery-production-e2e.json";

if (!new Set(["publish", "delete"]).has(phase)) {
  throw new Error("Usage: node scripts/gallery-production-e2e.js <publish|delete> [env-file] [state-file]");
}

loadDotEnv(envFile);
const config = loadConfig();
const telegram = new TelegramClient(config.botToken);
const siteClient = new SiteAdminClient({
  baseUrl: config.siteAdminUrl,
  secret: config.siteAdminSecret,
});
const controllerClient = new Proxy(telegram, {
  get(target, property) {
    if (property === "answerCallbackQuery") return async () => true;
    const value = Reflect.get(target, property);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
const controller = createGalleryAdmin({
  client: controllerClient,
  siteClient,
  config,
  logger: {
    error(message, details = {}) {
      console.error(JSON.stringify({ level: "error", message, error: details.error }));
    },
  },
  showPublicMenu: async () => {},
});

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function ownerMessage(fields = {}) {
  return {
    message_id: Date.now(),
    date: Math.floor(Date.now() / 1_000),
    chat: { id: Number(config.adminChatId), type: "private" },
    from: {
      id: Number(config.adminChatId),
      is_bot: false,
      first_name: "Production E2E",
    },
    ...fields,
  };
}

function ownerCallback(data) {
  return {
    id: `production-e2e-${Date.now()}`,
    from: ownerMessage().from,
    message: ownerMessage(),
    data,
  };
}

async function publicPayload() {
  const response = await fetch(new URL(`/api/site?e2e=${Date.now()}`, config.siteUrl), {
    headers: { "cache-control": "no-cache" },
  });
  assert(response.ok, `Public site API returned ${response.status}`);
  return response.json();
}

async function checkVariantUrls(photo, expectedStatus) {
  const paths = [
    photo.variants.thumb,
    photo.variants.fallback,
    ...photo.variants.avif.map((variant) => variant.src),
    ...photo.variants.webp.map((variant) => variant.src),
  ];
  for (const path of new Set(paths)) {
    const response = await fetch(new URL(path, config.siteUrl), { redirect: "manual" });
    assert(response.status === expectedStatus, `${path} returned ${response.status}, expected ${expectedStatus}`);
    if (expectedStatus === 200) {
      assert(response.headers.get("content-type")?.startsWith("image/"), `${path} is not an image`);
    }
  }
  return new Set(paths).size;
}

async function publish() {
  const before = await publicPayload();
  assert(Array.isArray(before.photos) && before.photos.length > 0, "Public gallery is empty");
  const sourcePhoto = before.photos[0];
  const sourceUrl = new URL(sourcePhoto.variants.fallback, config.siteUrl).toString();
  const marker = `Production E2E Telegram ${new Date().toISOString()}`;
  let created;

  try {
    const sent = await telegram.sendPhoto(config.adminChatId, sourceUrl, {
      caption: "🧪 Исходник для production-проверки галереи",
    });
    assert(Array.isArray(sent.photo) && sent.photo.length > 0, "Telegram did not return a photo file_id");

    const handled = await controller.handleMessage(
      ownerMessage({ photo: sent.photo, caption: marker }),
    );
    assert(handled, "Owner photo message was not handled by gallery admin");

    const photos = await siteClient.listPhotos();
    created = photos.find((photo) => photo.description.ru === marker);
    assert(created, "Uploaded draft was not found in the internal gallery");
    assert(created.published === false, "Uploaded photo was not created as a draft");

    await controller.handleCallback(ownerCallback(`ga:publish:${created.id}`));
    const afterPublish = (await siteClient.listPhotos()).find((photo) => photo.id === created.id);
    assert(afterPublish?.published === true, "Publish callback did not publish the draft");

    const publicAfter = await publicPayload();
    const publicPhoto = publicAfter.photos.find((photo) => photo.id === created.id);
    assert(publicPhoto, "Published photo is missing from the public site API");
    assert(publicPhoto.description.ru === marker, "Published RU description does not match");
    const variantCount = await checkVariantUrls(publicPhoto, 200);

    fs.writeFileSync(
      stateFile,
      `${JSON.stringify({ id: created.id, marker, photo: publicPhoto }, null, 2)}\n`,
      { mode: 0o600 },
    );
    console.log(JSON.stringify({
      ok: true,
      phase: "publish",
      photoId: created.id,
      publicPhotoCount: publicAfter.photos.length,
      variantCount,
      stateFile,
    }));
  } catch (error) {
    if (created?.id) {
      await siteClient.deletePhoto(created.id).catch(() => {});
    }
    throw error;
  }
}

async function remove() {
  const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
  const before = await siteClient.listPhotos();
  assert(before.some((photo) => photo.id === state.id), "E2E photo is missing before delete");

  const requested = await controller.handleCallback(ownerCallback(`ga:delete:${state.id}`));
  assert(requested, "Delete confirmation callback was not handled");
  const deleted = await controller.handleCallback(ownerCallback(`ga:delete-ok:${state.id}`));
  assert(deleted, "Confirmed delete callback was not handled");

  const internalAfter = await siteClient.listPhotos();
  assert(!internalAfter.some((photo) => photo.id === state.id), "Deleted photo remains in internal API");
  const publicAfter = await publicPayload();
  assert(!publicAfter.photos.some((photo) => photo.id === state.id), "Deleted photo remains in public API");
  const variantCount = await checkVariantUrls(state.photo, 404);
  fs.unlinkSync(stateFile);

  console.log(JSON.stringify({
    ok: true,
    phase: "delete",
    photoId: state.id,
    publicPhotoCount: publicAfter.photos.length,
    deletedVariantCount: variantCount,
  }));
}

await (phase === "publish" ? publish() : remove());
