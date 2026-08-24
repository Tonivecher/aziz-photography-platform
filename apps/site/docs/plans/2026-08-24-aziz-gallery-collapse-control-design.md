# Aziz gallery collapse control design

## Goal

Let visitors leave the long portfolio without repeatedly swiping through every photograph, while preserving the accepted gallery, booking CTAs, theme switch, mobile scroll path, SEO output and current visual identity.

## Approved behavior

- Show one restrained `Свернуть галерею` / `Skip gallery` control only while the portfolio section intersects the viewport.
- Keep it fixed near the lower-left safe area so it accompanies gallery scrolling without covering photographs or the existing lower-right social rail.
- On activation, jump directly to the `Об авторе` section and move keyboard focus to its heading.
- Hide the control as soon as the portfolio leaves the viewport and while the lightbox is open.
- Do not remove, reorder, collapse or otherwise mutate gallery records or DOM content; scrolling back restores the exact current gallery.

## Chosen implementation

- Use one `IntersectionObserver` attached to `#portfolio` and update visibility only on section entry and exit.
- Render a native button outside the gallery section, with a localized accessible name and a small existing arrow icon.
- Use an immediate `scrollIntoView` jump instead of a long smooth animation across the large gallery.
- Track activation through the consent-gated Yandex Metrica goal `gallery_skip` with `placement: portfolio`.

## Rejected alternatives

- A continuous `scroll` listener was rejected because it adds work throughout gallery scrolling.
- A CSS-only sticky child was rejected because the current portfolio intentionally uses `overflow: hidden`, which prevents reliable viewport stickiness without changing accepted layout behavior.
- Physically removing or collapsing gallery content was rejected because it would create a large layout shift, discard the visitor's position and increase regression risk.

## Visual and performance constraints

- No GSAP timeline, animation library call, backdrop blur, blend mode, shadow or new dependency.
- Touch target is at least 44 CSS pixels, focus is visible, and both themes retain sufficient contrast.
- The control must not overlap the mobile social rail at 393, 412 or 360 CSS pixels.
- The existing touch path remains free of scroll-linked GSAP work.

## Acceptance

- Desktop Chrome, Android Chrome and iPhone WebKit show the control only inside the portfolio.
- Mouse, touch, Enter and Space activate it; focus lands on the author heading.
- The control is absent before and after the portfolio and while a lightbox is open.
- No horizontal overflow, console errors, failed images or material 4x-CPU scroll regression.
- Site tests, typecheck, production build, live health, database quick check, Yandex verification hash and rollback readiness pass.

Approved by the owner on 2026-08-24 with immediate implementation authorized and no additional confirmation required.
