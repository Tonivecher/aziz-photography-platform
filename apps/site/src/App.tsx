import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Preloader } from "./components/Preloader";
import { InstagramDisclosure } from "./components/InstagramDisclosure";
import { MetrikaConsent } from "./components/MetrikaConsent";
import { ResponsiveImage } from "./components/ResponsiveImage";
import { RevealText } from "./components/RevealText";
import { SiteHeader } from "./components/SiteHeader";
import { SocialRail } from "./components/SocialRail";
import { trackMetrikaGoal } from "./metrika";
import type { Language, Photo, SitePayload, Theme } from "./types";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const bookingBotLinks = Object.freeze({
  hero: "https://t.me/K9adyrov_bot?start=site_hero",
  contact: "https://t.me/K9adyrov_bot?start=site_contact",
});

const authorImage = {
  width: 957,
  height: 1280,
  variants: {
    avif: [
      { width: 480, src: "/media/author-480.avif" },
      { width: 957, src: "/media/author-957.avif" },
    ],
    webp: [
      { width: 480, src: "/media/author-480.webp" },
      { width: 957, src: "/media/author-957.webp" },
    ],
    fallback: "/media/author-fallback.jpg",
    thumb: "/media/author-thumb.webp",
  },
};

function localized(photo: Photo, field: "title" | "description" | "alt", lang: Language) {
  return photo[field][lang];
}

function HeroLine({ value }: { value: string }) {
  const sentenceBreak = value.indexOf(". ");
  if (sentenceBreak === -1) return <>{value}</>;

  return (
    <>
      {value.slice(0, sentenceBreak + 1)}
      <br />
      {value.slice(sentenceBreak + 1)}
    </>
  );
}

function ArrowUpRight({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M6 18 18 6M9 6h9v9" />
    </svg>
  );
}

function ArrowDown() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 4v16M6 14l6 6 6-6" />
    </svg>
  );
}

const portfolioGroupDefinitions = [
  {
    id: "street-opening",
    labels: { ru: "Стрит-фотография в Москве", en: "Street photography in Moscow" },
    photoIds: ["pause", "between-lights", "night-route", "no-stop"],
  },
  {
    id: "studio-man",
    labels: { ru: "Индивидуальный мужской студийный портрет", en: "Individual male studio portraits" },
    photoIds: ["studio-man-full-length", "studio-man-seated", "studio-man-crossed-legs"],
  },
  {
    id: "street-closing",
    labels: { ru: "Уличные и fashion-портреты", en: "Street and fashion portraits" },
    photoIds: ["quiet-line", "first-snow", "city-light", "red-line"],
  },
  {
    id: "studio-couple",
    labels: { ru: "Парный студийный портрет", en: "Couple studio portraits" },
    photoIds: ["studio-couple-colour", "studio-couple-monochrome-close", "studio-couple-monochrome-full"],
  },
  {
    id: "studio-woman",
    labels: { ru: "Женский editorial-портрет в студии", en: "Female editorial studio portraits" },
    photoIds: ["studio-woman-monochrome-rest", "studio-woman-monochrome-smile", "studio-woman-monochrome-profile"],
  },
] as const;

function buildPortfolioGroups(photos: Photo[]) {
  const assigned = new Set<string>(portfolioGroupDefinitions.flatMap((group) => [...group.photoIds]));
  const groups = portfolioGroupDefinitions.map((group) => ({
    ...group,
    photos: photos.filter((photo) => (group.photoIds as readonly string[]).includes(photo.id)),
  }));
  const additional = photos.filter((photo) => !assigned.has(photo.id));
  return additional.length
    ? [...groups, { id: "additional", labels: { ru: "Другие работы", en: "Other work" }, photoIds: [], photos: additional }]
    : groups;
}

function Lightbox({ photo, lang, onClose }: { photo: Photo; lang: Language; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.body.classList.add("lightbox-open");
    window.addEventListener("keydown", onKeyDown);
    closeRef.current?.focus();
    return () => {
      document.body.classList.remove("lightbox-open");
      window.removeEventListener("keydown", onKeyDown);
      returnFocusRef.current?.focus();
    };
  }, [onClose]);

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={localized(photo, "title", lang)} onMouseDown={onClose}>
      <button ref={closeRef} className="lightbox__close" type="button" onClick={onClose} aria-label={lang === "ru" ? "Закрыть" : "Close"}>
        <span />
        <span />
      </button>
      <div className="lightbox__content" onMouseDown={(event) => event.stopPropagation()}>
        <ResponsiveImage photo={photo} sizes="94vw" alt={localized(photo, "alt", lang)} />
        {localized(photo, "description", lang) && (
          <div className="lightbox__caption">
            <p>{localized(photo, "description", lang)}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [payload, setPayload] = useState<SitePayload | null>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<Photo | null>(null);
  const [galleryControlVisible, setGalleryControlVisible] = useState(false);
  const [lang, setLangState] = useState<Language>(() => (localStorage.getItem("aziz-lang") === "en" ? "en" : "ru"));
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"));

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    localStorage.setItem("aziz-lang", next);
    document.documentElement.lang = next;
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next: Theme = current === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      document.documentElement.style.colorScheme = next;
      document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#101216" : "#f0efec");
      try {
        localStorage.setItem("aziz-theme", next);
      } catch {
        // Theme still applies for the current page when storage is unavailable.
      }
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === "ru"
        ? "Стрит-фотограф в Москве — Азиз | Портретная съёмка"
        : "Aziz — Street Photographer in Moscow | Portraits";
  }, [lang]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/site", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Не удалось загрузить портфолио");
        return (await response.json()) as SitePayload;
      })
      .then(setPayload)
      .catch((reason: Error) => {
        if (reason.name !== "AbortError") setError(reason.message);
      });
    return () => controller.abort();
  }, []);

  const assets = useMemo(() => {
    if (!payload) return null;
    const lightweight = window.matchMedia("(max-width: 700px), (pointer: coarse)").matches;
    const priority = payload.photos.slice(0, lightweight ? 1 : 3).map((photo) => {
      const variants = photo.variants.webp;
      return (lightweight ? variants[0]?.src : variants.at(-1)?.src) || photo.variants.fallback;
    });
    const author = lightweight ? authorImage.variants.webp[0].src : authorImage.variants.webp.at(-1)!.src;
    return [author, ...priority];
  }, [payload]);

  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    document.body.classList.toggle("is-loading", !ready);
    return () => document.body.classList.remove("is-loading");
  }, [ready]);

  useEffect(() => {
    if (!payload || typeof IntersectionObserver === "undefined") return;
    const portfolio = document.getElementById("portfolio");
    if (!portfolio) return;

    const observer = new IntersectionObserver(([entry]) => {
      setGalleryControlVisible(entry.isIntersecting);
    });
    observer.observe(portfolio);
    return () => observer.disconnect();
  }, [payload]);

  const collapseGallery = useCallback(() => {
    const about = document.getElementById("about");
    if (!about) return;

    trackMetrikaGoal("gallery_skip", { placement: "portfolio" });
    const previousScrollBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = "auto";
    about.scrollIntoView({ block: "start", behavior: "auto" });
    document.documentElement.style.scrollBehavior = previousScrollBehavior;
    requestAnimationFrame(() => {
      about.querySelector<HTMLElement>("#about-title")?.focus({ preventScroll: true });
    });
  }, []);

  useGSAP(
    () => {
      if (!ready || !payload) return;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const lightweightMotion = window.matchMedia("(max-width: 700px), (pointer: coarse)").matches;
      if (reduceMotion) {
        gsap.set([".portfolio-card", ".hero-reveal", ".reveal-line__inner", ".section-reveal"], { autoAlpha: 1, clearProps: "transform" });
        return;
      }

      const intro = gsap.timeline({ defaults: { ease: "power4.out" } });
      intro
        .from(".site-header", { autoAlpha: 0, y: -18, duration: 0.8 })
        .from(".hero-reveal", { yPercent: 115, duration: 1.15, stagger: 0.1 }, "-=0.55")
        .from(".hero__portrait-frame", { clipPath: "inset(100% 0 0 0)", duration: 1.25 }, "-=1.1")
        .from(".hero__portrait-frame img", { scale: 1.08, duration: 1.5 }, "-=1.3")
        .from(".hero__meta", { autoAlpha: 0, y: 20, duration: 0.7 }, "-=0.65")
        .from(".social-rail", { autoAlpha: 0, x: 16, duration: 0.6 }, "-=0.5");

      if (lightweightMotion) {
        gsap.set([".portfolio-card", ".reveal-line__inner", ".section-reveal"], { autoAlpha: 1, clearProps: "transform" });
        intro.eventCallback("onComplete", () => {
          gsap.set([".site-header", ".hero-reveal", ".hero__portrait-frame", ".hero__portrait-frame img", ".hero__meta", ".social-rail"], {
            clearProps: "transform,opacity,visibility,clipPath",
          });
        });
        return;
      }

      gsap.utils.toArray<HTMLElement>(".reveal-line__inner").forEach((line, index) => {
        if (line.closest(".hero")) return;
        gsap.from(line, {
          yPercent: 115,
          duration: 0.95,
          delay: (index % 3) * 0.06,
          ease: "power4.out",
          scrollTrigger: { trigger: line, start: "clamp(top 88%)", once: true },
        });
      });

      ScrollTrigger.batch(".portfolio-card", {
        start: "clamp(top 90%)",
        once: true,
        interval: 0.08,
        batchMax: 3,
        onEnter: (cards) =>
          gsap.fromTo(
            cards,
            { autoAlpha: 0, y: lightweightMotion ? 28 : 80, rotate: lightweightMotion ? 0 : (index) => (index % 2 ? 1.5 : -1.5) },
            { autoAlpha: 1, y: 0, rotate: 0, duration: lightweightMotion ? 0.55 : 1.05, stagger: lightweightMotion ? 0.04 : 0.1, ease: "power3.out", overwrite: true },
          ),
      });

      gsap.to(".hero__portrait-frame img", {
        yPercent: 4,
        ease: "none",
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 0.18 },
      });

      gsap.utils.toArray<HTMLElement>(".parallax-image img").forEach((image) => {
        gsap.fromTo(
          image,
          { yPercent: -2, scale: 1.025 },
          { yPercent: 2, scale: 1.025, ease: "none", scrollTrigger: { trigger: image, start: "top bottom", end: "bottom top", scrub: 0.18 } },
        );
      });

      document.fonts.ready.then(() => ScrollTrigger.refresh());
    },
    { scope: rootRef, dependencies: [ready, payload], revertOnUpdate: true },
  );

  if (error) {
    return (
      <main className="fatal-error">
        <p>{error}</p>
        <button type="button" onClick={() => window.location.reload()}>
          Повторить
        </button>
      </main>
    );
  }

  const settings = payload?.settings;
  const text = (key: string) => settings?.[`${key}_${lang}`] || "";
  const instagram = settings?.instagram || "https://www.instagram.com/k9adyrov_/";
  const telegram = settings?.telegram || "https://t.me/k9adyrov";
  const portfolioGroups = buildPortfolioGroups(payload?.photos || []);

  return (
    <div ref={rootRef} id="top" className={ready ? "site is-ready" : "site"}>
      {!ready && <Preloader assets={assets} onReady={onReady} />}
      {payload && (
        <>
          <a className="skip-link" href="#main-content">
            {lang === "ru" ? "К содержанию" : "Skip to content"}
          </a>
          <SiteHeader lang={lang} setLang={setLang} theme={theme} toggleTheme={toggleTheme} />
          <SocialRail instagram={instagram} telegram={telegram} lang={lang} />
          {galleryControlVisible && !selected && (
            <button
              className="gallery-collapse-control"
              type="button"
              onClick={collapseGallery}
              aria-label={lang === "ru" ? "Свернуть галерею и перейти к разделу об авторе" : "Skip the gallery and continue to the about section"}
            >
              <span>{lang === "ru" ? "Свернуть галерею" : "Skip gallery"}</span>
              <i aria-hidden="true"><ArrowDown /></i>
            </button>
          )}

          <main id="main-content">
            <section className="hero" aria-labelledby="hero-title">
              <div className="hero__copy">
                <p className="hero__eyebrow hero-reveal">{text("hero_eyebrow")}</p>
                <h1 id="hero-title">
                  <span className="hero__title-mask">
                    <span className="hero-reveal">{text("hero_title")}</span>
                  </span>
                </h1>
                <p className="hero__line hero-reveal">
                  <HeroLine value={text("hero_line")} />
                </p>
                <a
                  className="hero__booking hero-reveal"
                  href={bookingBotLinks.hero}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={lang === "ru" ? "Записаться на фотосессию в Москве через Telegram-бота" : "Book a photo shoot in Moscow through the Telegram bot"}
                  onClick={() => trackMetrikaGoal("booking_click", { placement: "hero", channel: "telegram_bot" })}
                >
                  <span>{lang === "ru" ? "Записаться на съёмку" : "Book a shoot"}</span>
                  <i aria-hidden="true"><ArrowUpRight /></i>
                </a>
                <p className="hero__booking-note">
                  {lang === "ru"
                    ? "Короткая заявка в Telegram-боте — Азиз получит её сразу."
                    : "A short Telegram bot form — Aziz receives it immediately."}
                </p>
              </div>
              <div className="hero__portrait-frame parallax-image">
                <ResponsiveImage photo={authorImage} sizes="(max-width: 760px) 78vw, 44vw" alt={lang === "ru" ? "Фотограф Азиз" : "Aziz, photographer"} priority />
              </div>
              <div className="hero__meta">
                <span>20</span>
                <span className="hero__meta-line" />
                <span>26</span>
              </div>
              <a className="hero__scroll" href="#portfolio" onClick={() => trackMetrikaGoal("portfolio_view")}>
                <span>{lang === "ru" ? "Смотреть работы" : "View work"}</span>
                <i aria-hidden="true"><ArrowDown /></i>
              </a>
            </section>

            <section className="manifesto section-light" aria-labelledby="manifesto-title">
              <p className="section-index">01 / {String(payload.photos.length).padStart(2, "0")}</p>
              <h2 id="manifesto-title">
                <RevealText>{text("intro_title")}</RevealText>
              </h2>
              <p className="manifesto__body">{text("intro_body")}</p>
            </section>

            <section id="portfolio" className="portfolio" aria-labelledby="portfolio-title">
              <div className="portfolio__heading">
                <p className="section-index section-index--dark">02 / {String(payload.photos.length).padStart(2, "0")}</p>
                <h2 id="portfolio-title">
                  <RevealText>{lang === "ru" ? "Москва после восьми" : "Moscow after eight"}</RevealText>
                </h2>
                <p>{lang === "ru" ? "Выбранные кадры" : "Selected frames"}</p>
              </div>
              <div className="portfolio__groups">
                {portfolioGroups.map((group, groupIndex) => (
                  <section className={`portfolio-group portfolio-group--${group.id}`} aria-labelledby={`portfolio-group-${group.id}`} key={group.id}>
                    <h3 className="visually-hidden" id={`portfolio-group-${group.id}`}>{group.labels[lang]}</h3>
                    <div className="portfolio-group__grid">
                      {group.photos.map((photo, photoIndex) => (
                        <figure className="portfolio-card" data-photo-id={photo.id} key={photo.id}>
                          <button
                            type="button"
                            className="portfolio-card__image parallax-image"
                            style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
                            onClick={() => {
                              trackMetrikaGoal("photo_open", { photo_id: photo.id, photo_style: group.id });
                              setSelected(photo);
                            }}
                            aria-label={`${lang === "ru" ? "Открыть" : "Open"}: ${localized(photo, "title", lang)}`}
                          >
                            <ResponsiveImage
                              photo={photo}
                              sizes="(max-width: 700px) 88vw, (max-width: 1200px) 70vw, 58vw"
                              alt={localized(photo, "alt", lang)}
                              priority={groupIndex === 0 && photoIndex === 0}
                            />
                            <span className="portfolio-card__open" aria-hidden="true"><ArrowUpRight /></span>
                          </button>
                          {localized(photo, "description", lang) && (
                            <figcaption>
                              <span>{String(photo.order + 1).padStart(2, "0")}</span>
                              <p>{localized(photo, "description", lang)}</p>
                            </figcaption>
                          )}
                        </figure>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </section>

            <section id="about" className="about section-light" aria-labelledby="about-title">
              <div className="about__portrait parallax-image">
                <ResponsiveImage photo={authorImage} sizes="(max-width: 760px) 92vw, 42vw" alt={lang === "ru" ? "Портрет Азиза" : "Portrait of Aziz"} />
              </div>
              <div className="about__copy">
                <p className="section-index">03 / 04</p>
                <h2 id="about-title" tabIndex={-1}>
                  <RevealText>{text("about_title")}</RevealText>
                </h2>
                <p>{text("about_body")}</p>
                <a className="text-link" href={telegram} target="_blank" rel="noreferrer" onClick={() => trackMetrikaGoal("telegram_click")}>
                  {lang === "ru" ? "Написать Азизу" : "Message Aziz"}
                  <span aria-hidden="true"><ArrowUpRight /></span>
                </a>
              </div>
            </section>

            <section id="contact" className="contact" aria-labelledby="contact-title">
              <p className="section-index section-index--dark">04 / 04</p>
              <h2 id="contact-title">
                <RevealText>{text("contact_title")}</RevealText>
              </h2>
              <div className="contact__bottom">
                <div className="contact__booking">
                  <p>{text("contact_body")}</p>
                  <a
                    className="contact__booking-button"
                    href={bookingBotLinks.contact}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={lang === "ru" ? "Оставить заявку на фотосессию в Telegram-боте" : "Send a photo shoot request through the Telegram bot"}
                    onClick={() => trackMetrikaGoal("booking_click", { placement: "contact", channel: "telegram_bot" })}
                  >
                    <span>{lang === "ru" ? "Оставить заявку в боте" : "Send a booking request"}</span>
                    <i aria-hidden="true"><ArrowUpRight /></i>
                  </a>
                </div>
                <div className="contact__links">
                  <a href={instagram} target="_blank" rel="nofollow noopener noreferrer" onClick={() => trackMetrikaGoal("instagram_click")}>
                    Instagram* <span><ArrowUpRight /></span>
                  </a>
                  <a href={telegram} target="_blank" rel="noopener noreferrer" onClick={() => trackMetrikaGoal("telegram_click")}>
                    {lang === "ru" ? "Написать Азизу лично" : "Message Aziz directly"} <span><ArrowUpRight /></span>
                  </a>
                </div>
              </div>
            </section>
          </main>

          <footer className="site-footer">
            <div className="site-footer__copyright">
              <span>© 2026 AZIZ</span>
              <span>{lang === "ru" ? "Все права защищены" : "All rights reserved"}</span>
            </div>
            <a className="site-footer__credit" href="https://github.com/Tonivecher" target="_blank" rel="noreferrer">
              {lang === "ru" ? "Разработано" : "Developed by"} <strong>Tony Vecher AI Lab</strong> <span aria-hidden="true"><ArrowUpRight /></span>
            </a>
            <nav className="site-footer__legal" aria-label={lang === "ru" ? "Юридическая информация" : "Legal information"}>
              <a href="/privacy">{lang === "ru" ? "Конфиденциальность" : "Privacy"}</a>
              <a href="/terms">{lang === "ru" ? "Условия" : "Terms"}</a>
              <a href="/admin" className="site-footer__admin" aria-label={lang === "ru" ? "Вход для автора" : "Author login"}>
                {lang === "ru" ? "Вход" : "Login"}
              </a>
            </nav>
            <InstagramDisclosure lang={lang} className="site-footer__instagram-disclosure" />
          </footer>

          {selected && <Lightbox photo={selected} lang={lang} onClose={() => setSelected(null)} />}
        </>
      )}
      <MetrikaConsent lang={lang} />
    </div>
  );
}
