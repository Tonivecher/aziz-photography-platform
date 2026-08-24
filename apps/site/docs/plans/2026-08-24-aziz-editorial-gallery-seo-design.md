# Aziz editorial gallery and image SEO — approved design

## Scope

- Preserve the current visual identity, photo-development preloader, legal footer, Yandex Metrica integration, routing, admin flow and deployment architecture.
- Replace the uniform portfolio sequence with an editorial, asymmetric gallery built with the existing React and CSS stack.
- Keep the approved old colour portrait with the red rose (`red-line`) and remove the two repetitive photographs `rose-walk` and `look-back` from the public portfolio.
- Import nine unique photographs from the supplied Google Drive folder. `DSC_8582 (1).JPG` is an exact duplicate of `DSC_8582.JPG` and must not be imported.

## Editorial structure

The final portfolio contains 17 photographs arranged as five unlabelled visual chapters:

1. existing Moscow street photographs;
2. three colour individual studio portraits of a man;
3. the remaining street photographs, including the single retained red-rose portrait;
4. three studio portraits of a couple, including colour and monochrome frames;
5. three monochrome individual studio portraits of a woman.

The groups use varied image scale, offset columns and deliberate whitespace. They must not resemble equal cards, a Pinterest masonry feed or a carousel. The photographs remain the only visible content inside the new groups: no invented titles, descriptions, badges or chapter labels.

## Responsive behaviour

- Desktop and tablet use deterministic CSS Grid compositions with explicit aspect ratios.
- Mobile preserves the group order and rhythm in a stable one- or two-column sequence without horizontal scrolling.
- No new layout or animation dependency is allowed.
- Image dimensions reserve space before loading to prevent layout shift.
- Only the first gallery image may receive elevated fetch priority; all later portfolio images use native lazy loading and asynchronous decoding.
- Existing image motion is reduced or disabled on touch-sized viewports and under `prefers-reduced-motion`.

## Image processing

- Generate responsive AVIF and WebP variants plus a JPEG fallback from each source.
- Use descriptive lowercase file identifiers instead of camera filenames.
- Keep output widths appropriate for the layout and high-density phone displays while avoiding delivery of the 6016-pixel originals.
- Strip unnecessary camera metadata from web derivatives. Preserve originals only outside the public web path.
- Verify file sizes, dimensions, orientation and visual rendering after conversion.

## SEO and semantics

- Do not invent artistic names for the new photographs.
- Store concise technical classifications only for accessibility and search semantics, for example individual studio portrait, couple portrait, monochrome portrait and street portrait.
- Every public image receives a natural Russian and English `alt` describing the actual people, pose, setting and photographic style without keyword stuffing.
- Surrounding section copy and structured data must communicate Aziz's real portfolio range: Moscow street photography, individual studio portraits, couple portraits and editorial/fashion portraits.
- Extend the homepage JSON-LD with an `ImageGallery` and representative `ImageObject` entries using the canonical image URLs and factual captions.
- Extend the image sitemap to include all 17 final public images with factual image titles derived from their semantic alt text.
- Update `llms.txt`, homepage metadata and the static SEO shell only where needed to reflect the expanded portfolio without making unsupported claims.
- Keep the canonical URL unchanged and submit the changed homepage, privacy-independent gallery content and sitemap through the existing IndexNow integration after deployment.

## Data and deployment safety

- Update the seed manifest so a fresh installation produces the same 17-photo portfolio.
- Apply the production data change transactionally after a verified SQLite backup.
- Copy only generated web derivatives into the persistent production media directory.
- Preserve unrelated site settings, sessions and administrator-managed data.
- Deploy through a new immutable release with rollback to the previous release and database backup if health checks fail.

## Verification

- Typecheck, tests and production build pass.
- API returns exactly 17 published photographs and contains no removed duplicate IDs.
- Generated HTML, API data, JSON-LD, image sitemap and `llms.txt` agree on the expanded photography styles.
- Browser checks cover desktop, iPhone-sized and Android-sized viewports, keyboard lightbox operation, reduced motion, lazy loading, zero console errors and no failed image requests.
- Live HTTPS, service health, Yandex verification file hash, Metrica consent behaviour and IndexNow submission remain valid.

## Owner decision

The owner approved editorial approach 1 on 2026-08-24 with the additional requirement that gallery grouping and image metadata support the existing Yandex/Russian SEO work and clearly demonstrate multiple photographic styles.
