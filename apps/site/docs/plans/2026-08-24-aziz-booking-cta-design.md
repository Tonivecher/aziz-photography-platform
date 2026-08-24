# Aziz booking CTA design

## Goal

Add a clear but restrained booking action that sends prospective clients directly to Aziz in Telegram without obscuring the photography or introducing a persistent floating control.

## Approved direction

- Place one compact editorial CTA in the hero copy, directly after the positioning line.
- Use `Записаться на фото` in Russian and `Book a shoot` in English.
- Open the existing Telegram URL in a new tab.
- Keep the existing portfolio-scroll and contact links unchanged.
- Use a rectangular dark treatment with an arrow, not a pill or floating widget.
- Preserve the existing monochrome visual system and typographic hierarchy.

## Interaction and accessibility

- Minimum 44 px touch target.
- Visible keyboard focus state.
- Restrained hover and pressed feedback using `transform` and color only.
- Disable non-essential movement under `prefers-reduced-motion`.
- Accessible name: booking a photo shoot in Moscow through Telegram.

## Analytics and SEO

- Track the action with the dedicated Yandex Metrica goal `booking_click`.
- Send `placement: hero` and `channel: telegram` parameters.
- Keep meaningful Russian and English link text in the rendered HTML.

## Verification

- Typecheck, automated tests and production build.
- Desktop Chrome, iPhone WebKit and Android Chrome viewport checks.
- Keyboard focus, touch size, external link attributes and Metrica call verification.
- Deploy through a versioned release with health checks and rollback path.
