export enum EventStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  SOLD_OUT = 'SOLD_OUT',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

export enum TierType {
  VIP = 'VIP',
  STANDARD = 'STANDARD',
}

export enum DiscountType {
  PERCENT = 'PERCENT',
  FIXED = 'FIXED',
}

export interface TicketTier {
  id: string;
  eventId: string;
  tierType: TierType;
  price: number;
  quota: number;
  soldCount: number;
}

export interface EventEntity {
  id: string;
  organizerId: string;
  title: string;
  eventDate: Date;
  venue: string;
  totalCapacity: number;
  status: EventStatus;
  tiers: TicketTier[];
  createdAt: Date;
}

export interface PromoCode {
  id: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  validUntil: Date;
  isActive: boolean;
}

export interface SalesRecord {
  id: string;
  eventId: string;
  tierId: string;
  promoCodeId?: string | null;
  quantity: number;
  finalAmount: number;
  purchasedAt: Date;
}

export interface CreateEventDTO {
  organizerId: string;
  title: string;
  eventDate: string;
  venue: string;
  totalCapacity: number;
  vipPrice: number;
  vipQuota: number;
  standardPrice: number;
  standardQuota: number;
}

export interface EventFilterDTO {
  search?: string;
  status?: EventStatus | 'ALL';
  dateFrom?: string;
  dateTo?: string;
}

export interface SalesSummaryRowDTO {
  eventId: string;
  title: string;
  venue: string;
  eventDate: string;
  status: EventStatus;
  totalCapacity: number;
  vipSold: number;
  vipQuota: number;
  vipPrice: number;
  standardSold: number;
  standardQuota: number;
  standardPrice: number;
  occupancyPercent: number;
  totalRevenue: number;
}

export interface KpiSummaryDTO {
  totalEvents: number;
  activeEvents: number;
  totalTicketsSold: number;
  grossRevenue: number;
  averageOccupancyPercent: number;
}

export interface IEventRepository {
  findById(id: string): Promise<EventEntity | null>;
  findAll(filter: EventFilterDTO): Promise<EventEntity[]>;
  save(event: EventEntity): Promise<EventEntity>;
  deleteDraft(id: string): Promise<void>;
  softCancel(id: string): Promise<void>;
}

export interface IQuotaManager {
  reserveTickets(
    eventId: string,
    tierType: TierType,
    qty: number,
    promoCode?: string
  ): Promise<SalesRecord>;
  releaseQuotas(eventId: string): Promise<void>;
}

export interface IReportExporter {
  exportXlsx(rows: SalesSummaryRowDTO[]): Promise<Buffer>;
  exportPdf(rows: SalesSummaryRowDTO[]): Promise<Buffer>;
}
