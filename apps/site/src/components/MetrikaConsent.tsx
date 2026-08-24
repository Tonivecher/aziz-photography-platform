import { useEffect, useState } from "react";
import { initializeMetrika, readMetrikaConsent, saveMetrikaConsent, type MetrikaConsent as Consent } from "../metrika";
import type { Language } from "../types";

export function MetrikaConsent({ lang }: { lang: Language }) {
  const [consent, setConsent] = useState<Consent | null>(() => readMetrikaConsent());

  useEffect(() => {
    if (consent === "granted") initializeMetrika();
  }, [consent]);

  if (consent !== null) return null;

  const choose = (next: Consent) => {
    saveMetrikaConsent(next);
    setConsent(next);
  };

  return (
    <aside className="metrika-consent" aria-label={lang === "ru" ? "Настройки аналитики" : "Analytics settings"}>
      <div className="metrika-consent__copy">
        <span className="metrika-consent__index">METRIKA / 01</span>
        <p>
          {lang === "ru"
            ? "Можно включить Яндекс Метрику: она помогает понять, какие работы смотрят чаще. Вебвизор запускается только после согласия."
            : "You can enable Yandex Metrica to help us understand which work is viewed most. Session recording starts only after consent."}
          {" "}<a href="/privacy">{lang === "ru" ? "Подробнее" : "Learn more"}</a>
        </p>
      </div>
      <div className="metrika-consent__actions">
        <button type="button" onClick={() => choose("denied")}>{lang === "ru" ? "Не разрешать" : "Decline"}</button>
        <button type="button" className="is-primary" onClick={() => choose("granted")}>{lang === "ru" ? "Разрешить" : "Allow"}</button>
      </div>
    </aside>
  );
}
