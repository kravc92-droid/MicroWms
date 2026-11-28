# Procurement API — система учёта заявок на закупку (бэкенд, этап 1 / MVP)

Бэкенд по Clean Architecture (.NET 10, ASP.NET Core, EF Core + PostgreSQL) в соответствии с архитектурным документом.

## Структура

| Проект | Содержимое |
| --- | --- |
| `src/Procurement.Domain` | Сущности (`PurchaseRequest`, `PurchaseRequestItem`, `Comment`, `Attachment`, `RequestEvent`, `AuditLog`, `Department`), статусы, правила переходов, доменные события |
| `src/Procurement.Application` | Команды и запросы, DTO, валидация (FluentValidation), разрешения |
| `src/Procurement.Infrastructure` | EF Core + Npgsql, аудит-перехватчик, ASP.NET Core Identity, JWT, генератор номеров `ЗК-ГГГГ-NNNNN` |
| `src/Procurement.Api` | Контроллеры, JWT-аутентификация, авторизация по разрешениям, ProblemDetails, Serilog, OpenAPI |
| `tests/Procurement.Tests` | Модульные тесты домена, валидаторов и аудит-перехватчика |

## Ключевые решения

- Статус ведётся на уровне позиций; статус заявки пересчитывается автоматически (частичный заказ/поставка учтены: `PartiallyOrdered`, `PartiallyDelivered`).
- Смена статуса — методы сущности (`item.MarkOrdered(...)`, `request.Submit(...)`), недопустимые переходы бросают `DomainException` → HTTP 409.
- Разрешения вместо ролей: роль — набор разрешений, состав хранится в таблице `role_permissions` и меняется без правки кода. Проверка — атрибут `[HasPermission(...)]` в API и `IPermissionChecker` в обработчиках.
- Оптимистичная блокировка через системный столбец `xmin` (конкурентное редактирование → 409 Conflict).
- Удаление логическое (`IsDeleted` + global query filter), время — UTC.
- История заявки — таблица `request_events` (пишется из доменных событий), технический аудит — `audit_logs` (пишется EF-перехватчиком).
- Согласование управляется настройкой `Features:ApprovalRequired` (по умолчанию выключено — отправленная заявка сразу «Согласованная»), включается без изменения схемы БД.

## Запуск

Локально с Docker (Postgres + API):

```bash
docker compose up --build
# OpenAPI: http://localhost:8080/openapi/v1.json
```

Миграции применяются и сидируются автоматически при старте (`DbInitializer`: роли и разрешения по умолчанию, админ из конфигурации `Seed:AdminPassword`).

Локально без Docker: поднять PostgreSQL и задать `ConnectionStrings:Database`.

## Тесты

```bash
dotnet test
```

## Конфигурация (не секреты в репозитории!)

| Параметр | Назначение |
| --- | --- |
| `ConnectionStrings:Database` | Строка подключения к PostgreSQL |
| `Jwt:Key`, `Jwt:Issuer`, `Jwt:Audience` | Подпись JWT (минимум 64 символа) |
| `Features:ApprovalRequired` | Включение согласования (этап 2) |
| `Seed:AdminPassword` | Пароль администратора при первом старте |

## Что сознательно отложено (по документу)

- Вложения (S3), email-уведомления, SignalR, Hangfire — этап 2.
- Интеграционные тесты API с Testcontainers — требуют Docker в среде CI; структура решений это допускает.
