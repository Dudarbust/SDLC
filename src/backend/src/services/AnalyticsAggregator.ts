import {
  EventEntity,
  EventStatus,
  KpiSummaryDTO,
  SalesSummaryRowDTO,
  TierType,
} from '../types/domain';

export class AnalyticsAggregator {
  public calculateEventRow(event: EventEntity): SalesSummaryRowDTO {
    const vip = event.tiers.find((t) => t.tierType === TierType.VIP);
    const std = event.tiers.find((t) => t.tierType === TierType.STANDARD);

    const vipSold = vip?.soldCount ?? 0;
    const vipQuota = vip?.quota ?? 0;
    const vipPrice = vip?.price ?? 0;

    const stdSold = std?.soldCount ?? 0;
    const stdQuota = std?.quota ?? 0;
    const stdPrice = std?.price ?? 0;

    const totalSold = vipSold + stdSold;
    const totalQuota = vipQuota + stdQuota;
    const occupancyPercent =
      totalQuota > 0 ? Number(((totalSold / totalQuota) * 100).toFixed(1)) : 0;

    const totalRevenue = Number((vipSold * vipPrice + stdSold * stdPrice).toFixed(2));

    return {
      eventId: event.id,
      title: event.title,
      venue: event.venue,
      eventDate: event.eventDate.toISOString(),
      status: event.status,
      totalCapacity: event.totalCapacity,
      vipSold,
      vipQuota,
      vipPrice,
      standardSold: stdSold,
      standardQuota: stdQuota,
      standardPrice: stdPrice,
      occupancyPercent,
      totalRevenue,
    };
  }

  public buildSummaryRows(events: EventEntity[]): SalesSummaryRowDTO[] {
    return events.map((ev) => this.calculateEventRow(ev));
  }

  public buildKpiSummary(events: EventEntity[]): KpiSummaryDTO {
    const rows = this.buildSummaryRows(events);
    const activeEvents = events.filter((e) => e.status === EventStatus.ACTIVE).length;
    const totalTicketsSold = rows.reduce((sum, r) => sum + r.vipSold + r.standardSold, 0);
    const grossRevenue = Number(rows.reduce((sum, r) => sum + r.totalRevenue, 0).toFixed(2));
    const averageOccupancyPercent =
      rows.length > 0
        ? Number((rows.reduce((sum, r) => sum + r.occupancyPercent, 0) / rows.length).toFixed(1))
        : 0;

    return {
      totalEvents: events.length,
      activeEvents,
      totalTicketsSold,
      grossRevenue,
      averageOccupancyPercent,
    };
  }
}
