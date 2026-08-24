export type Language = "ru" | "en";
export type Theme = "light" | "dark";

export type Localized = {
  ru: string;
  en: string;
};

export type ImageVariant = {
  width: number;
  src: string;
};

export type Photo = {
  id: string;
  originalName?: string;
  variants: {
    avif: ImageVariant[];
    webp: ImageVariant[];
    fallback: string;
    thumb: string;
  };
  width: number;
  height: number;
  title: Localized;
  description: Localized;
  alt: Localized;
  order: number;
  published: boolean;
  featured: boolean;
};

export type SiteSettings = Record<string, string>;

export type SitePayload = {
  settings: SiteSettings;
  photos: Photo[];
};
