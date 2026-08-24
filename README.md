# AZIZ Photography Platform

Сайт-портфолио фотографа, Telegram-бот для заявок и управление галереей с телефона — в одной production-системе.

<p>
  <a href="https://aziz.tonivecher.online/"><strong>Живой сайт</strong></a>
  &nbsp;·&nbsp;
  <a href="https://t.me/K9adyrov_bot"><strong>Telegram-бот</strong></a>
  &nbsp;·&nbsp;
  <a href="#проверка"><strong>Что проверено</strong></a>
</p>

<p align="center">
  <a href="https://aziz.tonivecher.online/">
    <img src="./assets/readme/site-hero-desktop.png" width="100%" alt="Главный экран сайта фотографа Азиза с записью через Telegram-бота">
  </a>
</p>

## Не отдельный сайт и отдельный бот

Клиент видит работы, нажимает «Записаться на съёмку» и сразу попадает в короткую заявку внутри Telegram. Азиз получает оформленное обращение и может взять его в работу.

Тем же ботом владелец управляет портфолио: загружает фотографию, проверяет черновик, добавляет описание, публикует, меняет порядок или удаляет. Бот не получает прямого доступа к базе и файлам — все операции выполняет сайт через закрытый localhost API.

<p align="center">
  <img src="./assets/readme/architecture.svg" width="100%" alt="Архитектура AZIZ Photography Platform: публичный сайт, Telegram-бот, закрытый API, SQLite и обработка изображений">
</p>

## Живой результат

<p align="center">
  <img src="./assets/readme/site-gallery-desktop.png" width="68%" alt="Редакционная фотогалерея в тёмной теме">
  <img src="./assets/readme/site-hero-mobile.png" width="27%" alt="Мобильная версия первого экрана сайта">
</p>

<p align="center">
  <img src="./assets/readme/site-lightbox.png" width="100%" alt="Полноэкранный просмотр фотографии с описанием">
</p>

## Что построено

### Сайт

- двуязычное портфолио RU/EN;
- редакционная адаптивная галерея вместо одинаковых карточек;
- светлая и тёмная темы без вспышки неправильной палитры;
- полноэкранный просмотр с клавиатурным управлением;
- браузерная админка владельца;
- загрузка, публикация, скрытие, featured-состояние, порядок и удаление фотографий;
- AVIF, WebP, JPEG fallback и thumbnail из одного исходника;
- мобильный режим без тяжёлой scroll-анимации;
- согласие на аналитику до запуска Яндекс Метрики.

### Telegram-бот

- пошаговая заявка на съёмку;
- услуги, стоимость, процесс, контакты и помощь;
- источник заявки из hero или контактного блока сайта;
- статусы «В работу», «Связались» и «Закрыть»;
- быстрый переход к Telegram-профилю клиента;
- отдельное owner-only управление фотогалереей;
- загрузка Telegram photo или JPEG/PNG/WebP document;
- черновик перед публикацией;
- редактирование RU/EN title, description и alt;
- публикация, скрытие, featured, reorder и точное удаление с подтверждением.

### SEO и индексирование

- фактические RU/EN title, description и alt-тексты;
- canonical URL и crawlable HTML shell;
- JSON-LD с ImageGallery и ImageObject;
- XML sitemap и image sitemap;
- IndexNow и подтверждение Яндекс Вебмастера;
- цели для booking, Telegram, portfolio и photo open;
- юридические страницы, copyright и consent-based analytics.

## Ключевое архитектурное решение

Сайт остаётся единственным владельцем SQLite, медиадиректории и обработки изображений.

Telegram-бот работает как безопасный пульт:

1. проверяет числовой Telegram ID владельца;
2. получает файл через Telegram;
3. передаёт его в закрытый API сайта;
4. сайт проверяет реальное содержимое изображения;
5. создаёт оптимизированные варианты и запись-черновик;
6. публикует только после явного подтверждения.

Internal API слушает localhost, требует отдельный Bearer-секрет и закрыт публичным Nginx-маршрутом. Скрытая кнопка не считается авторизацией: права проверяются в каждом административном handler.

## Структура репозитория

~~~text
.
├── apps/
│   ├── site/      # React + TypeScript + Express + SQLite + Sharp
│   └── bot/       # Node.js Telegram bot + lead gateway + gallery controller
├── assets/readme/ # реальные production-скриншоты и архитектурная схема
├── .github/       # CI для сайта и бота
├── package.json   # общие команды проверки
└── SECURITY.md    # границы публичной версии
~~~

Клиентские оригиналы фотографий, production-база, реальные секреты и серверные environment-файлы намеренно не публикуются. Код, тесты, спецификации и deployment-конфигурации сохранены.

## Локальная проверка

Требуется Node.js 22 или новее.

~~~bash
npm ci --prefix apps/site
npm run build
npm run test
~~~

Проверить отдельно:

~~~bash
npm run test:site
npm run test:bot
npm run typecheck
~~~

Для запуска сервисов скопируйте соответствующий .env.example в .env внутри apps/site и apps/bot и задайте собственные секреты. Production-значения из проекта в репозиторий не входят.

## Проверка

На исходном production-релизе выполнены:

- 15 тестов сайта;
- 26 тестов Telegram-бота;
- TypeScript typecheck;
- production build;
- live HTTPS и health checks;
- проверка публичного 404 для internal API;
- проверка systemd-сервисов без restart loop;
- реальный E2E: Telegram file, draft, описание, publish, public API, media variants, gallery, lightbox, delete и media 404.

На момент повторной проверки live-галерея содержала 18 опубликованных записей. Контент управляется отдельно от релизов кода.

## Deployment

В репозитории сохранены production-шаблоны:

- Nginx virtual host;
- systemd unit сайта;
- systemd unit Telegram-бота;
- health endpoints;
- versioned release и rollback-совместимая структура.

Перед любым live-релизом нужны резервная копия SQLite, инвентаризация media, проверка Nginx и контроль restart count после переключения.

---

Разработано [TonyVecher AI Lab](https://github.com/Tonivecher). Публичный репозиторий подготовлен как проверяемый engineering case study; права на фотографии принадлежат их владельцам.
