import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

export type ImageVariants = {
  avif: Array<{ width: number; src: string }>;
  webp: Array<{ width: number; src: string }>;
  fallback: string;
  thumb: string;
};

const MAX_PIXELS = 40_000_000;
const WIDTHS = [480, 960, 1440, 1920];

export async function processImage(input: Buffer | string, outputDir: string, id: string) {
  fs.mkdirSync(outputDir, { recursive: true, mode: 0o750 });
  const source = sharp(input, { failOn: "error", limitInputPixels: MAX_PIXELS });
  const metadata = await source.metadata();
  if (!metadata.width || !metadata.height) throw new Error("Не удалось прочитать размер изображения");
  if (metadata.width * metadata.height > MAX_PIXELS) throw new Error("Изображение слишком большое");

  const swapsDimensions = [5, 6, 7, 8].includes(metadata.orientation || 1);
  const displayWidth = swapsDimensions ? metadata.height : metadata.width;
  const displayHeight = swapsDimensions ? metadata.width : metadata.height;
  const portrait = displayHeight >= displayWidth;
  const widths = [...new Set(WIDTHS.map((width) => Math.min(width, displayWidth)))];
  const base = sharp(input, { failOn: "error", limitInputPixels: MAX_PIXELS }).rotate();
  const avif: ImageVariants["avif"] = [];
  const webp: ImageVariants["webp"] = [];

  for (const width of widths) {
    const avifName = `${id}-${width}.avif`;
    const webpName = `${id}-${width}.webp`;
    await base.clone().resize({ width, withoutEnlargement: true }).avif({ quality: 50, effort: 4 }).toFile(path.join(outputDir, avifName));
    await base.clone().resize({ width, withoutEnlargement: true }).webp({ quality: 82, effort: 4 }).toFile(path.join(outputDir, webpName));
    avif.push({ width, src: `/media/${avifName}` });
    webp.push({ width, src: `/media/${webpName}` });
  }

  const fallbackName = `${id}-fallback.jpg`;
  const thumbName = `${id}-thumb.webp`;
  await base.clone().resize({ width: Math.min(1920, displayWidth), withoutEnlargement: true }).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(outputDir, fallbackName));
  await base
    .clone()
    .resize({ width: 480, height: portrait ? 640 : 360, fit: "cover", withoutEnlargement: true })
    .webp({ quality: 76 })
    .toFile(path.join(outputDir, thumbName));

  return {
    width: displayWidth,
    height: displayHeight,
    variants: {
      avif,
      webp,
      fallback: `/media/${fallbackName}`,
      thumb: `/media/${thumbName}`,
    } satisfies ImageVariants,
  };
}

export function deleteImageVariants(outputDir: string, id: string) {
  if (!fs.existsSync(outputDir)) return;
  for (const name of fs.readdirSync(outputDir)) {
    if (name.startsWith(`${id}-`)) fs.unlinkSync(path.join(outputDir, name));
  }
}
