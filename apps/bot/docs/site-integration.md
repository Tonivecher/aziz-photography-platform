# Подключение формы сайта

Форма сайта должна отправлять данные в собственный backend. Backend пересылает их боту через защищённый endpoint. Значение `LEAD_WEBHOOK_SECRET` нельзя добавлять во frontend-код, HTML или публичные переменные сборки.

## Запрос к сервису бота

```http
POST /api/leads HTTP/1.1
Content-Type: application/json
Authorization: Bearer <LEAD_WEBHOOK_SECRET>

{
  "name": "Иван",
  "phone": "+7 999 123-45-67",
  "email": "ivan@example.ru",
  "telegram": "@ivan",
  "service": "Стрит-съёмка",
  "message": "Хочу съёмку вечером в центре Москвы",
  "requestType": "Запись на фотосъёмку",
  "source": "Форма на главной",
  "pageUrl": "https://aziz.tonivecher.online/",
  "consent": true
}
```

Обязательные поля:

- `name` — минимум два символа;
- хотя бы одно из `contact`, `phone`, `email`, `telegram`.

Успешный ответ имеет статус `202`:

```json
{
  "ok": true,
  "leadId": "m5abc123-a1b2c3"
}
```

## Пример server-side обработчика

```js
export async function sendLeadToTelegram(formData) {
  const response = await fetch(`${process.env.TELEGRAM_LEADS_URL}/api/leads`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.LEAD_WEBHOOK_SECRET}`,
    },
    body: JSON.stringify(formData),
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || "Не удалось отправить заявку");
  }
  return result;
}
```

`SITE_ORIGINS` ограничивает browser-origin для запросов. Серверные запросы обычно не содержат заголовок `Origin` и проходят проверку по секрету.

На текущей версии `aziz.tonivecher.online` публичной формы нет. Её нужно добавить в исходный проект сайта и отправлять данные через его backend. Прямой запрос из браузера к сервису бота не используется: он раскроет секрет интеграции.
