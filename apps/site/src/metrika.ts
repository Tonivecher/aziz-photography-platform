export const METRIKA_ID = 111879829;

export const METRIKA_CONSENT_KEY = "aziz-metrika-consent";

export type MetrikaConsent = "granted" | "denied";
export type MetrikaGoal = "telegram_click" | "instagram_click" | "portfolio_view" | "photo_open" | "booking_click" | "gallery_skip";

type YmFunction = ((...args: unknown[]) => void) & {
  a?: unknown[][];
  l?: number;
};

declare global {
  interface Window {
    ym?: YmFunction;
  }
}

export function readMetrikaConsent(): MetrikaConsent | null {
  const stored = localStorage.getItem(METRIKA_CONSENT_KEY);
  return stored === "granted" || stored === "denied" ? stored : null;
}

export function initializeMetrika() {
  if (typeof window === "undefined" || readMetrikaConsent() !== "granted") return;

  if (!window.ym) {
    const queue: YmFunction = (...args: unknown[]) => {
      queue.a = queue.a || [];
      queue.a.push(args);
    };
    queue.l = Date.now();
    window.ym = queue;
  }

  if (!document.querySelector<HTMLScriptElement>("script[data-yandex-metrika]")) {
    const script = document.createElement("script");
    script.async = true;
    script.dataset.yandexMetrika = String(METRIKA_ID);
    script.src = `https://mc.yandex.ru/metrika/tag.js?id=${METRIKA_ID}`;
    document.head.appendChild(script);
    window.ym(METRIKA_ID, "init", {
      id: METRIKA_ID,
      webvisor: true,
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
    });
  }
}

export function saveMetrikaConsent(consent: MetrikaConsent) {
  localStorage.setItem(METRIKA_CONSENT_KEY, consent);
  if (consent === "granted") initializeMetrika();
}

export function resetMetrikaConsent() {
  window.ym?.(METRIKA_ID, "destruct");
  localStorage.removeItem(METRIKA_CONSENT_KEY);
}

export function trackMetrikaGoal(goal: MetrikaGoal, params?: Record<string, string>) {
  if (readMetrikaConsent() !== "granted") return;
  initializeMetrika();
  window.ym?.(METRIKA_ID, "reachGoal", goal, params);
}
