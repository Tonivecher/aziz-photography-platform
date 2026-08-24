# Aziz preloader — «Проявка»

## Approved direction

- Concept: a photograph developing in a darkroom.
- First visit: approximately 2.2 seconds after priority assets are ready.
- Repeat visit in the same tab session: approximately 0.9 seconds.
- No sound, video, canvas, WebGL, or additional animation dependency.

## Sequence

1. Carbon-black field appears immediately.
2. A low-resolution monochrome portrait develops from blur and darkness.
3. Four focus-frame corners assemble around the portrait; the red focus dot pulses once.
4. Large `AZIZ` lettering reveals through a vertical mask while the real asset progress remains visible.
5. At 100%, a short white exposure flash crosses the frame.
6. The preloader opens vertically and hands control to the existing hero animation.

## Performance and accessibility

- Animate only `transform`, `opacity`, and `clip-path`; avoid layout animation.
- Reuse the existing small author thumbnail and current priority-image loading logic.
- Cap the safety timeout so a broken image cannot block the page.
- Respect `prefers-reduced-motion`: keep the branded composition but remove pulsing, blur travel, and extended movement.
- Hide decorative elements from assistive technology; keep a concise live loading status.

## Acceptance

- No horizontal overflow at 390 px.
- First and repeat sessions both finish and reveal the site.
- The loading percentage reflects asset readiness, not a fake endless timer.
- No console errors; build and automated tests pass.
- Visual QA on mobile and desktop before production deployment.
