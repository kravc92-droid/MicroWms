# Procurement frontend (Angular PWA)

Angular 22 + PrimeNG 22 клиент для системы учёта заявок на закупку (backend: `procurement-backend/`).

## Локальный запуск

```bash
npm install
npm start          # dev-сервер на http://localhost:4200
```

По умолчанию в dev-режиме API ожидается на `http://localhost:8080/api`
(`src/environments/environment.development.ts`). В production-сборке используется относительный путь `/api`.

Аккаунт по умолчанию (при seed через docker-compose): `admin` / `Admin_12345`.

## Возможности (этап 1)

- Вход по JWT, сессия в localStorage, автовыход при 401
- Навигация и действия скрываются по разрешениям (`core/permissions.ts`)
- Мои заявки / общая очередь (для тех, у кого `requests.viewAll`) с поиском, фильтрами по статусу и приоритету
- Создание и редактирование черновиков с позициями
- Карточка заявки: отправить, согласовать/отклонить, взять в работу, отменить
- Позиции: отметить заказанной (поставщик, номер заказа, ожидаемая поставка), поставленной, отменить с причиной
- Комментарии и история событий заявки
- Админка: пользователи, подразделения, роли (наборы разрешений), аудит

## Docker

```bash
docker build -t procurement-frontend .
# вместе с backend: сеть docker-compose из procurement-backend (сервис api)
```

Контейнер nginx отдаёт статику и проксирует `/api/` на `http://api:8080`.
EOF
echo done