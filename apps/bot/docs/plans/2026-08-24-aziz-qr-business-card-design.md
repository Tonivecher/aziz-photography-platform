# AZIZ QR cards and premium business card design

## Status

Approved visual direction on 2026-08-24.

## Deliverables

1. A phone wallpaper/card linking to the public Telegram bot.
2. A standalone rounded Telegram QR asset.
3. A two-sided physical business card:
   - side A links to the photography website;
   - side B links to the Telegram bot.
4. Print-ready artwork, production separations, and visual previews.

## Verified destinations

- Website: `https://aziz.tonivecher.online/`
- Telegram bot: `https://t.me/K9adyrov_bot`

## Approved visual direction

Concept name: **Smoked Titanium**.

- Genuine deep matte-black designer paper with a subtle dry grain.
- Square corners and a restrained landscape format.
- A thin glossy perimeter frame in a cool smoked-titanium/gunmetal tone.
- No gold, champagne, brass, bronze, copper, warm metallic reflections, neon, or decorative gradients.
- Minimal monochrome layout derived from the approved AZIZ phone wallpaper.
- Widely tracked `AZIZ` wordmark, a small red identity dot, and generous negative space.
- A warm-ivory QR plaque keeps both QR codes conventionally oriented and reliably scannable.
- Website side uses the `A` monogram inside the QR.
- Telegram side uses a restrained paper-plane symbol inside the QR.

## Business card construction

- Trim size: `90 x 50 mm`.
- Bleed: `3 mm` on all sides.
- Artwork size: `96 x 56 mm`.
- Recommended stock: `600-700 gsm` matte-black designer paper, or an equivalent duplex construction if required by the printer.
- Frame: approximately `0.35-0.5 mm`, positioned `3 mm` inside the trim line.
- Frame production: dark gunmetal ink or foil with a matching glossy spot finish. The printer may choose the compatible process while preserving the approved color and reflectivity.
- Typography and QR plaque require opaque white/ivory ink over the black stock.
- All production effects must be supplied as separate spot-color masks.

## Side A: website

- Label: `PORTFOLIO`.
- QR payload: `https://aziz.tonivecher.online/`.
- Central mark: serif `A` monogram.
- Accent: existing restrained red identity dot.

## Side B: Telegram bot

- Label: `TELEGRAM`.
- QR payload: `https://t.me/K9adyrov_bot`.
- Central mark: minimal Telegram paper plane.
- No bright Telegram-blue field; the bot side remains inside the smoked-titanium system.

## Telegram phone wallpaper

- Canvas: `1290 x 2796 px`, matching the approved website QR wallpaper.
- Preserve the approved AZIZ portrait, monochrome identity, graphite atmosphere, and visual hierarchy.
- Replace the portfolio action with `ЗАПИСАТЬСЯ НА СЪЁМКУ`.
- Replace the website QR with a rounded Telegram QR containing the paper-plane mark.
- Footer address: `T.ME/K9ADYROV_BOT`.
- Add only a restrained smoked-titanium distinction; it must remain recognizably part of the same series.

## QR reliability requirements

- Generate QR matrices deterministically; do not generate the functional code with an image model.
- Use high error correction before placing a central mark.
- Preserve finder patterns and a clear quiet zone.
- Verify the exact decoded payload for each standalone QR, wallpaper, preview, and final print render.
- Test both original-size files and realistic phone/printed-size renders.

## Acceptance checks

- Both QR destinations decode exactly.
- Print artwork includes bleed and no critical content outside the safe area.
- Spot masks align with the visual artwork.
- Typography remains legible at physical size.
- Matte paper and glossy frame are visibly distinct in the mockup.
- Final PDF pages render without clipping, missing fonts, transparency errors, or broken vectors.
