import assert from "node:assert/strict";
import test from "node:test";
import { createBot } from "../src/bot.js";
import { BUTTONS } from "../src/keyboards.js";

function createFakeClient() {
  const calls = [];
  return {
    calls,
    async sendMessage(...args) {
      calls.push(["sendMessage", ...args]);
    },
    async sendPhoto(...args) {
      calls.push(["sendPhoto", ...args]);
    },
    async answerCallbackQuery(...args) {
      calls.push(["answerCallbackQuery", ...args]);
    },
    async editMessageText(...args) {
      calls.push(["editMessageText", ...args]);
    },
    async getFile(fileId) {
      calls.push(["getFile", fileId]);
      return { file_path: "photos/test.jpg", file_size: 1_024 };
    },
    async downloadFile(filePath) {
      calls.push(["downloadFile", filePath]);
      return Buffer.from("test-image-buffer");
    },
  };
}

function createFakeSiteClient(initialPhotos = []) {
  const calls = [];
  const photos = structuredClone(initialPhotos);
  return {
    calls,
    photos,
    async listPhotos() {
      calls.push(["listPhotos"]);
      return structuredClone(photos);
    },
    async uploadPhoto(input) {
      calls.push(["uploadPhoto", input]);
      const photo = makePhoto(`photo-${photos.length + 1}`, photos.length, {
        descriptionRu: input.fields.descriptionRu,
      });
      photos.push(photo);
      return structuredClone(photo);
    },
    async updatePhoto(photoId, patch) {
      calls.push(["updatePhoto", photoId, patch]);
      const photo = photos.find((item) => item.id === photoId);
      if (!photo) throw Object.assign(new Error("not found"), { status: 404 });
      if (patch.titleRu !== undefined) photo.title.ru = patch.titleRu;
      if (patch.titleEn !== undefined) photo.title.en = patch.titleEn;
      if (patch.descriptionRu !== undefined) photo.description.ru = patch.descriptionRu;
      if (patch.descriptionEn !== undefined) photo.description.en = patch.descriptionEn;
      if (patch.altRu !== undefined) photo.alt.ru = patch.altRu;
      if (patch.altEn !== undefined) photo.alt.en = patch.altEn;
      if (patch.published !== undefined) photo.published = patch.published;
      if (patch.featured !== undefined) photo.featured = patch.featured;
      return structuredClone(photo);
    },
    async reorderPhotos(ids) {
      calls.push(["reorderPhotos", ids]);
      const reordered = ids.map((id) => photos.find((photo) => photo.id === id));
      photos.splice(0, photos.length, ...reordered);
      photos.forEach((photo, index) => {
        photo.order = index;
      });
      return structuredClone(photos);
    },
    async deletePhoto(photoId) {
      calls.push(["deletePhoto", photoId]);
      const index = photos.findIndex((photo) => photo.id === photoId);
      if (index < 0) throw Object.assign(new Error("not found"), { status: 404 });
      photos.splice(index, 1);
    },
  };
}

function makePhoto(id, order = 0, overrides = {}) {
  return {
    id,
    variants: {
      avif: [{ width: 480, src: `/media/${id}-480.avif` }],
      webp: [{ width: 480, src: `/media/${id}-480.webp` }],
      fallback: `/media/${id}-fallback.jpg`,
      thumb: `/media/${id}-thumb.webp`,
    },
    width: 800,
    height: 1_200,
    title: { ru: "Без названия", en: "Untitled" },
    description: { ru: overrides.descriptionRu ?? "", en: "" },
    alt: {
      ru: "Фотография из портфолио Азиза",
      en: "Photograph from Aziz's portfolio",
    },
    order,
    published: overrides.published ?? false,
    featured: false,
  };
}

const config = {
  adminChatId: "100",
  adminUserIds: [],
  companyName: "Азиз — фотограф",
  companyPhone: "",
  managerTelegram: "k9adyrov",
  siteUrl: "https://aziz.tonivecher.online/",
  services: ["Стрит-съёмка", "Другое"],
  timezone: "Europe/Moscow",
  maxPhotoBytes: 18 * 1_024 * 1_024,
};

function message(fromId, text, extra = {}) {
  return {
    message: {
      message_id: 1,
      text,
      chat: { id: fromId, type: "private" },
      from: { id: fromId, is_bot: false, first_name: `User ${fromId}` },
      ...extra,
    },
  };
}

function callback(fromId, data) {
  return {
    callback_query: {
      id: `callback-${fromId}-${data}`,
      data,
      from: { id: fromId, is_bot: false, first_name: `User ${fromId}` },
      message: { message_id: 5, text: "card", chat: { id: fromId, type: "private" } },
    },
  };
}

test("public users never see or invoke gallery administration", async () => {
  const client = createFakeClient();
  const siteClient = createFakeSiteClient();
  const bot = createBot({ client, siteClient, config, notifyLead: async () => {} });

  await bot.handleUpdate(message(999, "/start"));
  const replyButtons = client.calls[0][3].reply_markup.keyboard.flat().map((button) => button.text);
  assert.equal(replyButtons.includes(BUTTONS.ADMIN_SITE), false);

  await bot.handleUpdate(callback(999, "ga:menu"));
  const denial = client.calls.find(
    ([method, , options]) => method === "answerCallbackQuery" && options?.show_alert,
  );
  assert.ok(denial);
  assert.equal(siteClient.calls.length, 0);
});

test("owner uploads a draft, adds optional description and publishes it", async () => {
  const client = createFakeClient();
  const siteClient = createFakeSiteClient();
  const bot = createBot({ client, siteClient, config, notifyLead: async () => {} });

  await bot.handleUpdate(message(100, "/start"));
  const ownerButtons = client.calls[0][3].reply_markup.keyboard.flat().map((button) => button.text);
  assert.ok(ownerButtons.includes(BUTTONS.ADMIN_SITE));

  await bot.handleUpdate(message(100, BUTTONS.ADMIN_ADD));
  await bot.handleUpdate(
    message(100, undefined, {
      photo: [{ file_id: "small" }, { file_id: "largest", file_unique_id: "unique", file_size: 1_024 }],
    }),
  );
  assert.equal(bot.adminSessions.get("100").stage, "await_description");

  await bot.handleUpdate(message(100, "Описание из Telegram"));
  const upload = siteClient.calls.find(([method]) => method === "uploadPhoto");
  assert.equal(upload[1].fields.descriptionRu, "Описание из Telegram");
  assert.equal(siteClient.photos[0].published, false);
  assert.ok(client.calls.some(([method]) => method === "sendPhoto"));

  await bot.handleUpdate(callback(100, "ga:publish:photo-1"));
  assert.equal(siteClient.photos[0].published, true);
  assert.ok(
    client.calls.some(
      ([method, , text]) => method === "sendMessage" && String(text).includes("опубликована"),
    ),
  );
});

test("owner edits metadata and deletion requires matching confirmation", async () => {
  const client = createFakeClient();
  const siteClient = createFakeSiteClient([makePhoto("photo-1", 0, { published: true })]);
  const bot = createBot({ client, siteClient, config, notifyLead: async () => {} });

  await bot.handleUpdate(callback(100, "ga:field:dr:photo-1"));
  await bot.handleUpdate(message(100, "Новое описание"));
  assert.equal(siteClient.photos[0].description.ru, "Новое описание");

  await bot.handleUpdate(callback(100, "ga:delete:photo-1"));
  assert.equal(siteClient.photos.length, 1);
  await bot.handleUpdate(callback(100, "ga:delete-ok:wrong-photo"));
  assert.equal(siteClient.photos.length, 1);
  await bot.handleUpdate(callback(100, "ga:delete-ok:photo-1"));
  assert.equal(siteClient.photos.length, 0);
  assert.deepEqual(
    siteClient.calls.filter(([method]) => method === "deletePhoto"),
    [["deletePhoto", "photo-1"]],
  );
});
