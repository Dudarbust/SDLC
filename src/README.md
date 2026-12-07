# EventPulse Dashboard — Исходный код приложения

Реализация основного функционала панели организатора мероприятий согласно проектным документам `sdd/sdd-template.md`, `adr/adr-template.md` и итерационному плану ЛР №4.

## Структура
- `db/migrations/001_init_schema.sql` — SQL-миграция PostgreSQL (`users`, `events`, `ticket_tiers`, `promo_codes`, `sales_records`, B-Tree индексы и триггер проверки ограничений квот и цен).
- `backend/` — Node.js / Express / TypeScript REST API (`EventController`, `EventService`, `EventStateMachine`, `TicketQuotaManager` с изоляцией `SERIALIZABLE` и `SELECT ... FOR UPDATE`, `AnalyticsAggregator`, `ExportService` для Excel/PDF).
- `frontend/` — React / TypeScript / Zustand SPA (`App.tsx`, `EventCrudModal.tsx`, `SalesDashboardTable.tsx`, `KpiMetricsPanel.tsx`, `eventStateStore.ts`).
