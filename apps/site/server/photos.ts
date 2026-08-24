import crypto from "node:crypto";
import { z } from "zod";
import { db, type PhotoRow } from "./db.js";
import { mediaDir } from "./config.js";
import { deleteImageVariants, processImage, type ImageVariants } from "./images.js";

export const photoFieldsSchema = z.object({
  titleRu: z.string().max(120),
  titleEn: z.string().max(120),
  descriptionRu: z.string().max(600),
  descriptionEn: z.string().max(600),
  altRu: z.string().min(4).max(220),
  altEn: z.string().min(4).max(220),
  published: z.boolean(),
  featured: z.boolean(),
});

export const photoPatchSchema = photoFieldsSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "Нет изменений" });

export type PhotoFields = z.infer<typeof photoFieldsSchema>;
export type PhotoPatch = z.infer<typeof photoPatchSchema>;

export class PhotoServiceError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
    this.name = "PhotoServiceError";
  }
}

export function serializePhoto(row: PhotoRow, admin = false) {
  return {
    id: row.id,
    originalName: admin ? row.original_name : undefined,
    variants: JSON.parse(row.variants_json) as ImageVariants,
    width: row.width,
    height: row.height,
    title: { ru: row.title_ru, en: row.title_en },
    description: { ru: row.description_ru, en: row.description_en },
    alt: { ru: row.alt_ru, en: row.alt_en },
    order: row.sort_order,
    published: Boolean(row.published),
    featured: Boolean(row.featured),
  };
}

export type SerializedPhoto = ReturnType<typeof serializePhoto>;

export function listPhotos(admin = false) {
  const where = admin ? "" : "WHERE published = 1";
  const rows = db
    .prepare(`SELECT * FROM photos ${where} ORDER BY sort_order ASC, created_at ASC`)
    .all() as PhotoRow[];
  return rows.map((row) => serializePhoto(row, admin));
}

function getPhotoRow(id: string) {
  return db.prepare("SELECT * FROM photos WHERE id = ?").get(id) as PhotoRow | undefined;
}

export function getPhoto(id: string, admin = true) {
  const row = getPhotoRow(id);
  if (!row) throw new PhotoServiceError("Фотография не найдена", 404);
  return serializePhoto(row, admin);
}

export async function createPhoto(
  file: { buffer: Buffer; originalname: string },
  fields: PhotoFields,
) {
  const id = crypto.randomUUID();
  let processed = false;

  try {
    const result = await processImage(file.buffer, mediaDir, id);
    processed = true;
    const order = (
      db.prepare("SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM photos").get() as {
        next: number;
      }
    ).next;
    db.prepare(`
      INSERT INTO photos (
        id, original_name, variants_json, width, height, title_ru, title_en,
        description_ru, description_en, alt_ru, alt_en, sort_order,
        published, featured, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      file.originalname,
      JSON.stringify(result.variants),
      result.width,
      result.height,
      fields.titleRu,
      fields.titleEn,
      fields.descriptionRu,
      fields.descriptionEn,
      fields.altRu,
      fields.altEn,
      order,
      fields.published ? 1 : 0,
      fields.featured ? 1 : 0,
      Date.now(),
    );
    return getPhoto(id);
  } catch (error) {
    if (processed) deleteImageVariants(mediaDir, id);
    throw error;
  }
}

function rowToFields(row: PhotoRow): PhotoFields {
  return {
    titleRu: row.title_ru,
    titleEn: row.title_en,
    descriptionRu: row.description_ru,
    descriptionEn: row.description_en,
    altRu: row.alt_ru,
    altEn: row.alt_en,
    published: Boolean(row.published),
    featured: Boolean(row.featured),
  };
}

export function updatePhoto(id: string, patch: PhotoPatch) {
  const row = getPhotoRow(id);
  if (!row) throw new PhotoServiceError("Фотография не найдена", 404);
  const fields = photoFieldsSchema.parse({ ...rowToFields(row), ...patch });

  db.prepare(`
    UPDATE photos SET
      title_ru = ?, title_en = ?, description_ru = ?, description_en = ?,
      alt_ru = ?, alt_en = ?, published = ?, featured = ?
    WHERE id = ?
  `).run(
    fields.titleRu,
    fields.titleEn,
    fields.descriptionRu,
    fields.descriptionEn,
    fields.altRu,
    fields.altEn,
    fields.published ? 1 : 0,
    fields.featured ? 1 : 0,
    id,
  );
  return getPhoto(id);
}

export function reorderPhotos(ids: string[]) {
  const currentIds = listPhotos(true).map((photo) => photo.id);
  const requestedIds = new Set(ids);
  if (
    ids.length !== currentIds.length ||
    requestedIds.size !== ids.length ||
    currentIds.some((id) => !requestedIds.has(id))
  ) {
    throw new PhotoServiceError("Список фотографий изменился. Обновите галерею.", 409);
  }

  const update = db.prepare("UPDATE photos SET sort_order = ? WHERE id = ?");
  db.transaction(() => ids.forEach((id, index) => update.run(index, id)))();
  return listPhotos(true);
}

export function deletePhoto(id: string) {
  const row = getPhotoRow(id);
  if (!row) throw new PhotoServiceError("Фотография не найдена", 404);
  db.prepare("DELETE FROM photos WHERE id = ?").run(id);
  deleteImageVariants(mediaDir, id);
}
