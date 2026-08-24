import type { ImgHTMLAttributes } from "react";
import type { Photo } from "../types";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet"> & {
  photo: Pick<Photo, "variants" | "width" | "height">;
  sizes: string;
  priority?: boolean;
};

function srcSet(items: Array<{ width: number; src: string }>) {
  return items.map((item) => `${item.src} ${item.width}w`).join(", ");
}

export function ResponsiveImage({ photo, sizes, priority = false, alt = "", ...props }: Props) {
  return (
    <picture>
      <source media="(max-width: 700px), (pointer: coarse)" type="image/webp" srcSet={srcSet(photo.variants.webp)} sizes={sizes} />
      <source type="image/avif" srcSet={srcSet(photo.variants.avif)} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet(photo.variants.webp)} sizes={sizes} />
      <img
        {...props}
        src={photo.variants.fallback}
        width={photo.width}
        height={photo.height}
        sizes={sizes}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
      />
    </picture>
  );
}
