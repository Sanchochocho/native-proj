# Проверка After School Quest 1.1.0

## Проверено 6 декабря 2026

- `npx expo export --platform android` завершился успешно: Metro собрал 1614 модулей, Hermes bundle размером около 4,2 МБ.
- Expo и `expo-notifications` обновлены до совместимых с SDK версий `58.1.1` и `58.1.11`; `npx expo install --check` сообщил `Dependencies are up to date`.
- `npm audit fix` обновил `cross-spawn` до `7.1.2` и убрал critical advisory. Остались 3 moderate advisory для `minimatch`; автоматическое принудительное исправление требует downgrade Expo до SDK 52, поэтому оно не применялось.
- Expo загрузил из `.env` `EXPO_PUBLIC_SUPABASE_URL` и `EXPO_PUBLIC_SUPABASE_ANON_KEY`; значения ключей не выводились.
- Миграция `supabase/world_leaderboard.sql` выполнена в Supabase-проекте `fechkpefaslklpijcoxf`.
- Контрольный SQL-запрос подтвердил таблицы игроков, ежедневных снимков и значков, представление мирового рейтинга, три функции и расписание `59 23 * * *` (ежедневно в 23:59 UTC).
- Anonymous Sign-Ins включены в Supabase Auth и остались включёнными после перезагрузки страницы.
- `git diff --check` прошёл без ошибок пробелов и конфликтных маркеров.
- `npx expo start --lan` запустил Metro на локальной сети; QR-код выведен в терминал. ADB на ноутбуке не установлен.

## Не проверено

- Открытие приложения на физическом Android-устройстве: нужно отсканировать QR-код в Expo Go, пока Metro запущен.
- Полный пользовательский сценарий с настоящей базой SQLite Expo на устройстве.
- Визуальная проверка интерфейса на разных размерах экрана.
- CAPTCHA для гостевых регистраций не настроена. RPC рейтинга принимает очки от клиента, поэтому модифицированный клиент может их накрутить.

## Запуск

```bash
npm install
npx expo start
```

Для Android открой проект в совместимой версии Expo Go либо собери development build. После изменения `.env` перезапусти Expo с `npx expo start -c`.
