# Aziz lightweight theme toggle design

## Goal

Add a light/dark theme switch inspired by the supplied segmented sun/moon control without adding measurable scroll work, another fixed layer or an animation dependency.

## Direction

- Integrate the control into the existing header beside the language selector.
- Use one capsule track, one sliding thumb and custom inline sun/moon SVG marks.
- Keep the treatment monochrome, compact and consistent with the AZIZ header.
- Preserve the accepted booking CTA, gallery layout and mobile performance path.

## Runtime architecture

- Theme state is a single `data-theme="light|dark"` attribute on `<html>`.
- CSS custom properties provide the palette; no component tree rewrites and no animation engine.
- A small inline head script applies saved or system theme before CSS paints to prevent a light-theme flash.
- `localStorage` stores an explicit visitor choice.
- The theme-color meta value follows the active theme.

## Interaction and accessibility

- Use a native button with `role="switch"` and `aria-checked`.
- Localized accessible names describe the action available.
- Keep a visible keyboard focus ring and a touch-friendly target.
- Animate only the thumb transform and icon opacity; reduced-motion collapses the transition.

## Performance constraints

- No React context, third-party package, GSAP timeline, scroll listener, backdrop blur or extra fixed element.
- No changes to the mobile no-ScrollTrigger path.
- Theme switching performs one root attribute write, one storage write and one meta update.

## Verification

- Light/dark screenshots on desktop, Android Chrome and iPhone WebKit.
- Refresh persistence, system-theme fallback, language labels, keyboard operation and no-flash bootstrap.
- Repeat the 4x CPU Android touch-scroll benchmark in dark mode.
- Typecheck, automated tests, production build and versioned live deployment.
