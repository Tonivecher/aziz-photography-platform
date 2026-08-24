# Aziz Telegram bot booking CTA design

## Goal

Make the existing public Telegram bot the primary booking route without adding a floating control, competing with the portfolio, or regressing mobile scroll performance.

## Approved placement and copy

- Keep the existing hero CTA in its accepted position and styling.
- Change its destination to the public booking bot.
- Keep the benefit-led button label `Записаться на съёмку` / `Book a shoot`.
- Add restrained supporting copy below it: `Короткая заявка в Telegram-боте — Азиз получит её сразу.` / `A short Telegram bot form — Aziz receives it immediately.`
- Repeat the same booking action in the final contact section as `Оставить заявку в боте` / `Send a booking request`.
- Keep Aziz's personal Telegram as a secondary `Написать Азизу лично` / `Message Aziz directly` link.
- Do not add the bot to the header, social rail, footer, JSON-LD `sameAs`, or a floating/sticky layer.

## Booking flow

- Hero link: `https://t.me/K9adyrov_bot?start=site_hero`.
- Contact link: `https://t.me/K9adyrov_bot?start=site_contact`.
- The bot recognizes both payloads and starts the native booking form immediately after Telegram sends `/start <payload>`.
- The payload is retained as a non-personal lead source so Aziz can distinguish hero and contact conversions.
- A normal `/start` still opens the existing public menu.
- Gallery administration remains owner-only and is never exposed by the public booking links.

## Analytics and SEO

- Reuse the existing Yandex Metrica goal `booking_click` to preserve reporting continuity.
- Send `channel: telegram_bot` and `placement: hero|contact`.
- Use visible semantic anchors with localized accessible names and HTTPS `t.me` links.
- Keep the existing personal Telegram identity in structured data; the booking bot is a conversion endpoint, not a public identity.

## Performance and verification

- Reuse existing CTA and contact components; add no dependency, animation, fixed layer, scroll listener, or runtime integration request.
- Add bot tests for supported, unknown, and ordinary `/start` paths and for preserved lead source.
- Verify typecheck, production build, site tests, bot tests, live bot health, mobile/desktop behavior, Yandex verification, Metrica parameters, and the production booking flow without creating a real customer lead.

Approved by the owner on 2026-08-24 with immediate implementation authorized.
