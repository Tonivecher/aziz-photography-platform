import { useEffect, useState } from "react";
import { InstagramDisclosure } from "./components/InstagramDisclosure";
import { MetrikaConsent } from "./components/MetrikaConsent";
import { resetMetrikaConsent } from "./metrika";
import type { Language } from "./types";

type LegalPageKind = "privacy" | "terms";

const updated = {
  ru: "24 августа 2026 года",
  en: "24 August 2026",
};

const privacy = {
  ru: {
    title: "Политика конфиденциальности",
    lead: "Здесь без мелкого шрифта: какие данные возникают при работе сайта, зачем они нужны и как связаться с владельцем.",
    sections: [
      {
        title: "1. Кто обрабатывает данные",
        body: [
          "Оператором персональных данных является владелец сайта aziz.tonivecher.online — фотограф Азиз. По вопросам обработки данных можно написать в Telegram: @k9adyrov.",
          "Политика применяется только к этому сайту. При переходе в Instagram*, Telegram или на другие внешние ресурсы действуют правила соответствующих сервисов.",
        ],
      },
      {
        title: "2. Какие данные могут обрабатываться",
        body: [
          "При открытии сайта сервер может автоматически получать IP-адрес, тип браузера и устройства, дату и время запроса, адрес запрошенной страницы и технические сведения об ошибках. Эти данные нужны для безопасной и стабильной работы сайта.",
          "Выбранный язык и выбор по аналитике сохраняются локально в браузере. Служебная cookie авторизации создаётся только после успешного входа владельца в закрытую панель управления.",
          "Только после согласия посетителя сайт подключает Яндекс Метрику со счётчиком 111879829. Метрика может использовать cookie и localStorage, получать технические сведения о браузере и устройстве, источник перехода, просмотренные страницы, клики и прокрутку. Вебвизор может записывать взаимодействие со страницей. На сайте нет публичной формы заявки, оплаты или рассылки.",
        ],
      },
      {
        title: "3. Цели и основания обработки",
        body: [
          "Технические данные используются для показа страниц, защиты от злоупотреблений, диагностики ошибок и поддержания безопасности. Обрабатывается только объём данных, необходимый для этих целей.",
          "Данные Яндекс Метрики используются для оценки посещаемости, востребованности работ и удобства сайта. Основанием для подключения аналитики является согласие посетителя, которое можно не предоставлять.",
          "Если посетитель сам пишет Азизу через Telegram или Instagram*, дальнейшее общение происходит по его инициативе и регулируется также правилами выбранного сервиса.",
        ],
      },
      {
        title: "4. Хранение и защита",
        body: [
          "Технические журналы хранятся только в течение срока, необходимого для безопасности и диагностики, после чего удаляются или перезаписываются. Сессия панели управления имеет ограниченный срок действия. Настройка языка и выбор по аналитике остаются в браузере до изменения или очистки данных сайта. Сроки хранения данных Метрики определяются настройками счётчика и правилами Яндекса.",
          "Для защиты данных используются HTTPS, ограничение попыток входа, закрытые административные маршруты и служебные меры безопасности сервера.",
        ],
      },
      {
        title: "5. Передача третьим лицам",
        body: [
          "Данные не продаются и не передаются для рекламы. Техническая обработка может выполняться хостинг-провайдером в объёме, необходимом для работы сайта и исполнения требований закона.",
          "При согласии на аналитику сведения передаются сервису Яндекс Метрика. Обработка выполняется Яндексом по его условиям и политике конфиденциальности.",
          "Переход по ссылкам на Telegram, Instagram* и GitHub означает прямое обращение к этим сервисам; они могут получать технические данные по собственным правилам.",
        ],
      },
      {
        title: "6. Права посетителя",
        body: [
          "Посетитель вправе запросить сведения об обработке своих персональных данных, потребовать их уточнения, блокирования или удаления, а также отозвать ранее данное согласие, если обработка основана на согласии.",
          "Выбор по аналитике можно изменить на этой странице. После отказа счётчик не загружается при следующих посещениях. Для удаления уже сохранённых cookie и localStorage очистите данные сайта в браузере.",
          "Обращение можно направить через Telegram @k9adyrov. В обращении нужно указать, как идентифицировать запрос и куда направить ответ. Также можно обратиться в Роскомнадзор или в суд.",
        ],
      },
      {
        title: "7. Обновление политики",
        body: [
          "Политика может меняться при доработке сайта или изменении требований закона. Актуальная редакция всегда размещается по этому адресу.",
        ],
      },
    ],
  },
  en: {
    title: "Privacy Policy",
    lead: "No fine print: what data appears when the website operates, why it is needed, and how to contact the owner.",
    sections: [
      {
        title: "1. Data controller",
        body: [
          "The data controller is the owner of aziz.tonivecher.online, photographer Aziz. For privacy enquiries, contact @k9adyrov on Telegram.",
          "This policy applies only to this website. Instagram*, Telegram, GitHub and other external services operate under their own policies.",
        ],
      },
      {
        title: "2. Data that may be processed",
        body: [
          "When the website is opened, the server may automatically receive the IP address, browser and device type, request date and time, requested page, and technical error data. This information is required for secure and stable operation.",
          "The selected language and analytics choice are stored locally in the browser. An essential authentication cookie is created only after the owner successfully signs in to the private administration panel.",
          "Only after consent, the website loads Yandex Metrica counter 111879829. Metrica may use cookies and localStorage and receive browser, device, referral, page-view, click, and scroll data. Webvisor may record interactions with the page. The website has no public enquiry form, payment flow, or mailing list.",
        ],
      },
      {
        title: "3. Purposes and legal grounds",
        body: [
          "Technical data is used to deliver pages, prevent abuse, diagnose errors, and maintain security. Only the data necessary for these purposes is processed.",
          "Yandex Metrica data is used to understand visits, portfolio engagement, and website usability. Analytics is loaded on the basis of the visitor's consent, which may be declined.",
          "If a visitor contacts Aziz through Telegram or Instagram*, that communication is initiated by the visitor and is also governed by the selected service's terms.",
        ],
      },
      {
        title: "4. Retention and security",
        body: [
          "Technical logs are retained only as long as necessary for security and diagnostics, then deleted or overwritten. Administration sessions expire. Language and analytics preferences remain in the browser until changed or cleared. Metrica retention follows the counter settings and Yandex terms.",
          "HTTPS, login rate limiting, protected administration routes, and server-side security controls are used to protect data.",
        ],
      },
      {
        title: "5. Third parties",
        body: [
          "Data is not sold or provided for advertising. A hosting provider may process technical data only as necessary to operate the website and comply with applicable law.",
          "If analytics is accepted, data is transferred to Yandex Metrica and processed by Yandex under its terms and privacy policy.",
          "Opening links to Telegram, Instagram*, or GitHub connects directly to those services, which may receive technical data under their own policies.",
        ],
      },
      {
        title: "6. Your rights",
        body: [
          "You may request information about your personal data, ask for correction, restriction or deletion, and withdraw consent where processing is based on consent.",
          "You can change the analytics choice on this page. After refusal, the counter will not load on future visits. Clear this website's browser data to remove previously stored cookies and localStorage values.",
          "Send a request to @k9adyrov on Telegram and include enough information to identify the request and deliver a response. You may also contact the competent data protection authority or a court.",
        ],
      },
      {
        title: "7. Policy updates",
        body: ["This policy may change when the website or applicable law changes. The current version is always published at this address."],
      },
    ],
  },
};

const terms = {
  ru: {
    title: "Условия использования",
    lead: "Сайт можно смотреть и показывать друзьям. Забирать фотографии себе и использовать их без разрешения — нельзя.",
    sections: [
      {
        title: "1. Назначение сайта",
        body: [
          "aziz.tonivecher.online — персональное портфолио фотографа Азиза. Материалы сайта носят информационный характер и не являются публичной офертой. Условия конкретной съёмки согласовываются отдельно.",
        ],
      },
      {
        title: "2. Авторские права",
        body: [
          "Фотографии, тексты, дизайн и другие материалы сайта охраняются законодательством об интеллектуальной собственности. Исключительные права принадлежат их правообладателям.",
          "Без предварительного письменного разрешения запрещены копирование, скачивание с целью повторной публикации, изменение, продажа, коммерческое использование, размещение в социальных сетях и СМИ, а также использование материалов для обучения моделей машинного обучения.",
          "Допускаются просмотр сайта, сохранение ссылки и её отправка другим людям. Цитирование возможно только в случаях и пределах, прямо предусмотренных законом, с указанием автора и активной ссылкой на источник.",
        ],
      },
      {
        title: "3. Изображения людей",
        body: [
          "Публикация фотографии на сайте не даёт посетителю права использовать изображение человека, присутствующего в кадре. Вопросы авторских прав и права на изображение рассматриваются отдельно.",
        ],
      },
      {
        title: "4. Внешние ссылки",
        body: [
          "Сайт содержит ссылки на Telegram, Instagram* и GitHub. Владелец сайта не управляет содержанием и правилами этих сервисов и не отвечает за их доступность.",
        ],
      },
      {
        title: "5. Работа сайта",
        body: [
          "Владелец поддерживает актуальность портфолио, но не гарантирует непрерывную и безошибочную работу сайта. Доступ может временно ограничиваться для обновления или защиты сервиса.",
        ],
      },
      {
        title: "6. Разрешение и претензии",
        body: [
          "Чтобы согласовать публикацию фотографии, коммерческое использование или сообщить о возможном нарушении прав, напишите в Telegram @k9adyrov и приложите ссылку на материал.",
        ],
      },
    ],
  },
  en: {
    title: "Terms of Use",
    lead: "You may view the website and share its link. You may not take or reuse the photographs without permission.",
    sections: [
      {
        title: "1. Purpose",
        body: [
          "aziz.tonivecher.online is photographer Aziz's personal portfolio. Its content is informational and does not constitute a public offer. Terms of a particular shoot are agreed separately.",
        ],
      },
      {
        title: "2. Copyright",
        body: [
          "Photographs, text, design, and other website materials are protected by intellectual property law. Exclusive rights belong to their respective rights holders.",
          "Without prior written permission, you may not copy, download for republication, alter, sell, use commercially, publish on social media or in the press, or use the materials to train machine-learning models.",
          "You may view the website, save its link, and share that link. Quotation is permitted only where and to the extent allowed by law, with attribution and an active source link.",
        ],
      },
      {
        title: "3. Images of people",
        body: [
          "Publication on this website does not grant visitors permission to use the likeness of any person shown. Copyright and image rights are separate matters.",
        ],
      },
      {
        title: "4. External links",
        body: [
          "The website links to Telegram, Instagram*, and GitHub. The website owner does not control those services, their rules, content, or availability.",
        ],
      },
      {
        title: "5. Availability",
        body: [
          "The owner aims to keep the portfolio current but does not guarantee uninterrupted or error-free access. The website may be temporarily restricted for maintenance or security.",
        ],
      },
      {
        title: "6. Permissions and claims",
        body: [
          "To request publication or commercial-use permission, or to report a possible rights issue, contact @k9adyrov on Telegram and include a link to the relevant material.",
        ],
      },
    ],
  },
};

export function LegalPage({ kind }: { kind: LegalPageKind }) {
  const [lang, setLang] = useState<Language>(() => (localStorage.getItem("aziz-lang") === "en" ? "en" : "ru"));
  const content = kind === "privacy" ? privacy[lang] : terms[lang];
  const displayTitle = kind === "privacy" && lang === "ru" ? "Политика конфи\u00adденциаль\u00adности" : content.title;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `${content.title} — AZIZ`;
    localStorage.setItem("aziz-lang", lang);
  }, [content.title, lang]);

  return (
    <div className={`legal-page legal-page--${kind} legal-page--${lang}`}>
      <header className="legal-header">
        <a href="/" className="legal-header__brand" aria-label={lang === "ru" ? "Вернуться на главную" : "Return home"}>
          <i aria-hidden="true" /> AZIZ
        </a>
        <div className="legal-header__language" aria-label={lang === "ru" ? "Выбор языка" : "Language selection"}>
          <button type="button" className={lang === "ru" ? "is-active" : ""} onClick={() => setLang("ru")} aria-pressed={lang === "ru"}>RU</button>
          <span>/</span>
          <button type="button" className={lang === "en" ? "is-active" : ""} onClick={() => setLang("en")} aria-pressed={lang === "en"}>EN</button>
        </div>
      </header>

      <main className="legal-main">
        <a className="legal-back" href="/">← {lang === "ru" ? "На главную" : "Back home"}</a>
        <p className="legal-kicker">AZIZ / LEGAL</p>
        <h1 aria-label={content.title}>{displayTitle}</h1>
        <p className="legal-lead">{content.lead}</p>
        <p className="legal-updated">{lang === "ru" ? "Редакция от" : "Last updated"} {updated[lang]}</p>

        {kind === "privacy" && (
          <button
            type="button"
            className="legal-consent-reset"
            onClick={() => {
              resetMetrikaConsent();
              window.location.reload();
            }}
          >
            {lang === "ru" ? "Изменить выбор по аналитике" : "Change analytics choice"}
          </button>
        )}

        <div className="legal-sections">
          {content.sections.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {section.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </section>
          ))}
        </div>
      </main>

      <footer className="legal-footer">
        <span>© 2026 AZIZ. {lang === "ru" ? "Все права защищены." : "All rights reserved."}</span>
        <nav aria-label={lang === "ru" ? "Юридическая информация" : "Legal information"}>
          <a href="/privacy">{lang === "ru" ? "Конфиденциальность" : "Privacy"}</a>
          <a href="/terms">{lang === "ru" ? "Условия использования" : "Terms of use"}</a>
        </nav>
        <InstagramDisclosure lang={lang} className="legal-footer__instagram-disclosure" />
      </footer>
      <MetrikaConsent lang={lang} />
    </div>
  );
}
