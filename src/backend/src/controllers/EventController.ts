import { Request, Response } from 'express';
import { EventService } from '../services/EventService';
import { AnalyticsAggregator } from '../services/AnalyticsAggregator';
import { EventFilterDTO, EventStatus, IQuotaManager, IReportExporter, TierType } from '../types/domain';

export class EventController {
  constructor(
    private readonly eventService: EventService,
    private readonly quotaManager: IQuotaManager,
    private readonly analyticsAggregator: AnalyticsAggregator,
    private readonly reportExporter: IReportExporter
  ) {}

  public createEvent = async (req: Request, res: Response): Promise<void> => {
    try {
      const event = await this.eventService.createWithTiers(req.body);
      res.status(201).json(event);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  };

  public listEvents = async (req: Request, res: Response): Promise<void> => {
    try {
      const filter: EventFilterDTO = {
        search: req.query.search as string | undefined,
        status: req.query.status as EventStatus | 'ALL' | undefined,
        dateFrom: req.query.dateFrom as string | undefined,
        dateTo: req.query.dateTo as string | undefined,
      };
      const events = await this.eventService.listEvents(filter);
      res.json({
        items: this.analyticsAggregator.buildSummaryRows(events),
        kpi: this.analyticsAggregator.buildKpiSummary(events),
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  };

  public publishEvent = async (req: Request, res: Response): Promise<void> => {
    try {
      const updated = await this.eventService.transitionStatus(req.params.id, EventStatus.ACTIVE);
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  };

  public deleteOrCancelEvent = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await this.eventService.deleteOrCancel(req.params.id);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  };

  public reserveTicketsWebhook = async (req: Request, res: Response): Promise<void> => {
    try {
      const { tierType, quantity, promoCode } = req.body as {
        tierType: TierType;
        quantity: number;
        promoCode?: string;
      };
      const record = await this.quotaManager.reserveTickets(
        req.params.id,
        tierType,
        quantity,
        promoCode
      );
      res.status(201).json(record);
    } catch (err) {
      res.status(409).json({ error: (err as Error).message });
    }
  };

  public exportAnalytics = async (req: Request, res: Response): Promise<void> => {
    try {
      const format = (req.query.format as string) || 'xlsx';
      const events = await this.eventService.listEvents({});
      const rows = this.analyticsAggregator.buildSummaryRows(events);

      if (format === 'pdf') {
        const pdf = await this.reportExporter.exportPdf(rows);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename="eventpulse-sales.pdf"');
        res.send(pdf);
      } else {
        const xlsx = await this.reportExporter.exportXlsx(rows);
        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader('Content-Disposition', 'attachment; filename="eventpulse-sales.xlsx"');
        res.send(xlsx);
      }
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  };
}
