# Student Card MVP

Цифровая платформа студенческих скидок. **Минималистичный дизайн**: мало элементов, понятная навигация, без лишней графики.

## Стек

- TypeScript + Node.js
- Next.js (App Router) + React
- PostgreSQL
- `pg`
- bcryptjs
- AES-256-GCM app-level encryption for personal data
- HMAC-signed QR tokens + live server-side validation
- RBAC: `student`, `partner`, `admin`
- Audit log
- In-app + email notifications (email requires provider webhook)
- Языки: `ru`, `ky`, `en`

## Что входит в MVP

- Студент: регистрация, загрузка документа, подтверждение админом, подписка, цифровая карта, QR, партнёры/скидки, история покупок.
- Партнёр: регистрация, подтверждение админом, процентные скидки, веб-сканер QR + ручной ввод ID, подтверждение покупки, транзакции, комиссия, отчёты за день/месяц, CSV.
- Админ: проверка студентов/партнёров, подписка/цена, ручное подтверждение оплаты, статистика.
- Безопасность: хеширование паролей, шифрование ПДн, RBAC, CSRF, `httpOnly` cookies, `SameSite`, security headers, idempotency, backups docs.

## Запуск локально

1. Установить Node.js 20+ и PostgreSQL (или Docker).
2. Скопировать env:

```bash
cp .env.example .env
npm run keygen
# вставить сгенерированные секреты в .env
```

3. Поднять PostgreSQL. Вариант Docker:

```bash
docker compose up -d postgres
```

4. Установить зависимости:

```bash
npm install
```

На Windows если `npm` заблокирован PowerShell, используйте `npm.cmd`.

5. Применить миграции и seed:

```bash
npm run setup
```

6. Запустить:

```bash
npm run dev
```

Открыть `http://localhost:3000`.

Admin seed: `ADMIN_EMAIL` + `ADMIN_PASSWORD`. В production обязательно задать сильный `ADMIN_PASSWORD` и не коммитить `.env`.

## Google auth

Опциональный Google OAuth 2.0 для входа и регистрации студента/партнёра.

Нужно создать OAuth 2.0 Web application в Google Cloud и задать env:

```bash
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=https://your-domain/api/auth/google/callback
```

Authorized redirect URI в Google Cloud должен совпадать с `GOOGLE_REDIRECT_URI`. Если переменная не задана, используется `APP_URL + /api/auth/google/callback`. Без `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` кнопки `Continue with Google` показываются, но OAuth не настроен.

Google-регистрация создаёт аккаунт `pending`; студент/партнёр всё равно проходит проверку администратора. Для студента нужно отдельно загрузить студенческий документ. Google `email_verified=true` обязателен.

Миграции: `migrations/001_init.sql`, `migrations/002_google_auth.sql`, `migrations/003_demo_bishkek_partners.sql`, `migrations/004_bishkek_universities.sql`; запуск `npm run migrate` применяет все `.sql` по порядку.

## Университеты Бишкека

`migrations/004_bishkek_universities.sql` добавляет список вузов Бишкека в `universities`, `city='Bishkek'`, `country='Kyrgyzstan'`. `/api/universities` отдаёт активные университеты; регистрация студента использует этот список. Источник: Wikipedia `Category:Universities_in_Bishkek`. Страницы людей из категории не добавляются. `npm run migrate` применяет миграцию.

## Demo-данные партнёров Бишкека

`migrations/003_demo_bishkek_partners.sql` добавляет **fictional demo companies in Bishkek**, demo products и demo discounts для показа `/partners`. Данные помечены `(demo)` / `DEMO ONLY`, **не являются реальными предложениями партнёров**, не содержат реальные ИНН/контакты; `verification_status='verified'` только для демонстрации. Для production удалить демо-данные и подтвердить реальные скидки с компаниями.

Добавлена таблица `products` и `discounts.product_id`. `GET /api/partners` возвращает `partners`, `products`, `discounts`.

## Оплата подписки в MVP

Платёжный провайдер не подключён. Студент уведомляет об оплате; администратор подтверждает оплату; система активирует подписку и карту. Цена настраивается админом / `SUBSCRIPTION_PRICE`.

## Комиссия

В исходных материалах точный размер комиссии **не задан**. MVP создаёт `commission_settings` с placeholder `5%`, `commission_base=final_amount`, `commission_payer=partner`. Админ может изменить. Перед production выбрать точную комиссию, базу и кто платит. Комиссия считается только по `confirmed` покупкам.

## QR

QR не содержит персональные данные. Формат:

```text
sc1.<base64url-payload>.<base64url-HMAC-SHA256-signature>
```

Payload: `{ v, cardPublicId, nonce, issuedAt }`. При сканировании сервер проверяет подпись, live-статус карты/подписки/студента/партнёра. Статичный скриншот не подтверждает подписку. Повтор покупки защищён `idempotency_key` UNIQUE + `purchase.status` + DB transaction + `SELECT ... FOR UPDATE`.

## База данных

Миграция: `migrations/001_init.sql`. Запуск: `npm run migrate`. Seed: `npm run seed`.

Таблицы: `users`, `sessions`, `universities`, `students`, `student_documents`, `partners`, `discounts`, `subscriptions`, `payments`, `cards`, `purchases`, `transactions`, `commission_settings`, `audit_log`, `notifications`, `consents`.

## Резервное копирование

MVP не включает managed backup. Для production нужны зашифрованные регулярные backups PostgreSQL + документов, PITR, retention, проверка восстановления. Пример: `pg_dump`/`pg_basebackup`, encrypted storage, restore test.

## Юридика

Юрисдикция не определена. Нужны политика конфиденциальности, пользовательское соглашение, согласия, договоры с партнёрами, хранение/удаление данных по закону (152-ФЗ / GDPR / другое). Это не юридическая консультация.

## Тесты

```bash
npm test
npm run build
```
