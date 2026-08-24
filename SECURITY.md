# Security

Этот репозиторий содержит публичную версию production-кода без реальных секретов, базы данных и клиентских оригиналов фотографий.

## Не публикуются

- Telegram bot token;
- owner и admin credentials;
- lead webhook secret;
- internal gallery API secret;
- production session secret;
- SQLite database, WAL/SHM и owner-managed records;
- environment-файлы сервера;
- исходные фотографии клиента.

Все значения в .env.example являются демонстрационными placeholders.

## Сообщить о проблеме

Не публикуйте найденную уязвимость в открытом issue. Свяжитесь с владельцем через [Telegram](https://t.me/ai_nickolai) и укажите затронутый компонент, условия воспроизведения и возможное влияние.
