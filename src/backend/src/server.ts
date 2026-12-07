import express from 'express';
import { Pool } from 'pg';
import { PostgresEventRepository } from './repositories/PostgresEventRepository';
import { TicketQuotaManager } from './services/TicketQuotaManager';
import { EventService } from './services/EventService';
import { AnalyticsAggregator } from './services/AnalyticsAggregator';
import { ExcelPdfExporter } from './services/ExportService';
import { EventController } from './controllers/EventController';

const app = express();
app.use(express.json());

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/eventpulse',
});

const repository = new PostgresEventRepository(pool);
const quotaManager = new TicketQuotaManager(pool);
const eventService = new EventService(repository, quotaManager);
const analyticsAggregator = new AnalyticsAggregator();
const reportExporter = new ExcelPdfExporter();
const controller = new EventController(
  eventService,
  quotaManager,
  analyticsAggregator,
  reportExporter
);

app.post('/api/events', controller.createEvent);
app.get('/api/events', controller.listEvents);
app.post('/api/events/:id/publish', controller.publishEvent);
app.delete('/api/events/:id', controller.deleteOrCancelEvent);
app.post('/api/events/:id/reserve', controller.reserveTicketsWebhook);
app.get('/api/reports/export', controller.exportAnalytics);

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => {
  console.log(`EventPulse API listening on port ${PORT}`);
});
