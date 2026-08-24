import type { Language, Theme } from "../types";

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="3.4" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.7 12H2.5M21.5 12h-2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M17.8 15.2A7.4 7.4 0 0 1 8.8 6.2a7.5 7.5 0 1 0 9 9Z" />
      <path d="m17.8 4 .35.8.8.35-.8.35-.35.8-.35-.8-.8-.35.8-.35.35-.8ZM20.2 8.2l.25.55.55.25-.55.25-.25.55-.25-.55-.55-.25.55-.25.25-.55Z" />
    </svg>
  );
}

type Props = {
  lang: Language;
  setLang: (lang: Language) => void;
  theme: Theme;
  toggleTheme: () => void;
};

export function SiteHeader({ lang, setLang, theme, toggleTheme }: Props) {
  const dark = theme === "dark";
  return (
    <header className="site-header">
      <a className="site-header__brand" href="#top" aria-label="Aziz — наверх">
        <span className="focus-dot" />
        <span className="site-header__word">AZIZ</span>
      </a>
      <nav aria-label={lang === "ru" ? "Основная навигация" : "Main navigation"}>
        <a href="#portfolio">{lang === "ru" ? "Работы" : "Work"}</a>
        <a href="#about">{lang === "ru" ? "Об авторе" : "About"}</a>
        <a href="#contact">{lang === "ru" ? "Контакт" : "Contact"}</a>
      </nav>
      <div className="site-header__controls">
        <button
          className="theme-toggle"
          type="button"
          role="switch"
          aria-checked={dark}
          aria-label={lang === "ru" ? "Тёмная тема" : "Dark theme"}
          title={dark ? (lang === "ru" ? "Включить светлую тему" : "Use light theme") : (lang === "ru" ? "Включить тёмную тему" : "Use dark theme")}
          onClick={toggleTheme}
        >
          <span className="theme-toggle__thumb" aria-hidden="true" />
          <span className="theme-toggle__icon theme-toggle__sun" aria-hidden="true"><SunIcon /></span>
          <span className="theme-toggle__icon theme-toggle__moon" aria-hidden="true"><MoonIcon /></span>
        </button>
        <div className="language-switch" aria-label={lang === "ru" ? "Выбор языка" : "Language selector"}>
          <button className={lang === "ru" ? "is-active" : ""} type="button" onClick={() => setLang("ru")} aria-pressed={lang === "ru"}>
            RU
          </button>
          <span>/</span>
          <button className={lang === "en" ? "is-active" : ""} type="button" onClick={() => setLang("en")} aria-pressed={lang === "en"}>
            EN
          </button>
        </div>
      </div>
    </header>
  );
}
