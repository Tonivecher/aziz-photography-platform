# Aziz Photography — approved design

## Direction

- Selected concept: **Москва после восьми**.
- Primary language: Russian, with RU/EN switch.
- Public hostname: `aziz.tonivecher.online`.
- Do not mention VDNKh anywhere on the public site.
- Palette: warm milk-white, pale silver, carbon black, graphite, restrained red focus accent.
- Typography: high-contrast editorial serif paired with a narrow modern grotesk.

## Experience

- Short real preloader tracks priority image readiness, then reveals the hero through a mask.
- Hero starts on a light editorial field and transitions into a dark cinematic portfolio stage.
- Headings reveal line-by-line from clipped masks; images reveal with restrained translate/scale motion.
- Effects use transforms and opacity only, respect `prefers-reduced-motion`, and simplify on small/low-power devices.
- Instagram and Telegram stay accessible from a fixed social rail and appear again in the contact section.

## Content

- Existing portfolio images `photo_2026-08-23 16.28.02.jpeg` through `photo_2026-08-23 16.28.12.jpeg` remain in the initial portfolio.
- `photo_2026-08-23 16.28.13.jpeg` is Aziz's portrait for the author section.
- Selected additions from the second set:
  - `IMG_6407.JPG`
  - `IMG_6412.JPG`
  - `IMG_6410.JPG`
- Copy must be concrete, concise, human, and free of generic photography slogans or fabricated claims.

## Public links

- Instagram: `https://www.instagram.com/k9adyrov_?igsi=MTdqazhmMzVvMmtmbg%3D%3D&utm_source=qr`
- Telegram: `https://t.me/k9adyrov`
- Footer credit: `Разработано Tony Vecher AI Lab`, linked to `https://github.com/Tonivecher`.

## Admin

- Protected single-owner login.
- Upload photographs, edit Russian and English title/description/alt text, reorder, publish/unpublish, choose featured images, and delete items.
- Store content in SQLite and originals/optimized derivatives on the server.
- Secure HTTP-only session cookies, hashed credentials, upload validation, rate limiting, and CSRF-safe same-origin mutations.

## Acceptance

- Responsive from small phones to wide desktop.
- Keyboard-accessible controls and visible focus states.
- Optimized responsive AVIF/WebP/JPEG derivatives, lazy loading below the fold, priority loading only for the hero.
- Build, tests, browser QA, and production HTTPS checks must pass before handoff.
