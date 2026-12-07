import {
  CreateEventDTO,
  EventEntity,
  EventFilterDTO,
  EventStatus,
  IEventRepository,
  IQuotaManager,
  TierType,
} from '../types/domain';
import { EventStateMachine } from './EventStateMachine';

export class EventService {
  constructor(
    private readonly repository: IEventRepository,
    private readonly quotaManager: IQuotaManager
  ) {}

  public validateBusinessRules(dto: CreateEventDTO): void {
    if (!dto.title || dto.title.trim().length === 0) {
      throw new Error('BR-1: Event title cannot be empty');
    }
    if (!dto.venue || dto.venue.trim().length === 0) {
      throw new Error('BR-1: Event venue cannot be empty');
    }
    const parsedDate = new Date(dto.eventDate);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= Date.now()) {
      throw new Error('BR-1: Event date must be in the future');
    }
    if (dto.totalCapacity <= 0) {
      throw new Error('BR-2: Total capacity must be strictly positive');
    }
    if (dto.vipQuota <= 0 || dto.standardQuota <= 0) {
      throw new Error('BR-2: Both VIP and Standard quotas must be greater than zero');
    }
    if (dto.vipQuota + dto.standardQuota > dto.totalCapacity) {
      throw new Error(
        `BR-2: Sum of quotas (${dto.vipQuota + dto.standardQuota}) exceeds venue capacity (${dto.totalCapacity})`
      );
    }
    if (dto.vipPrice <= 0 || dto.standardPrice <= 0) {
      throw new Error('BR-2: Ticket prices must be strictly positive');
    }
    if (dto.vipPrice < dto.standardPrice) {
      throw new Error('BR-2: VIP ticket price must be >= Standard ticket price');
    }
  }

  public async createWithTiers(dto: CreateEventDTO): Promise<EventEntity> {
    this.validateBusinessRules(dto);
    const event: EventEntity = {
      id: '',
      organizerId: dto.organizerId,
      title: dto.title.trim(),
      eventDate: new Date(dto.eventDate),
      venue: dto.venue.trim(),
      totalCapacity: dto.totalCapacity,
      status: EventStatus.DRAFT,
      createdAt: new Date(),
      tiers: [
        {
          id: '',
          eventId: '',
          tierType: TierType.VIP,
          price: dto.vipPrice,
          quota: dto.vipQuota,
          soldCount: 0,
        },
        {
          id: '',
          eventId: '',
          tierType: TierType.STANDARD,
          price: dto.standardPrice,
          quota: dto.standardQuota,
          soldCount: 0,
        },
      ],
    };
    return this.repository.save(event);
  }

  public async listEvents(filter: EventFilterDTO): Promise<EventEntity[]> {
    return this.repository.findAll(filter);
  }

  public async transitionStatus(id: string, targetStatus: EventStatus): Promise<EventEntity> {
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new Error(`Event ${id} not found`);
    }

    const totalQuota = existing.tiers.reduce((acc, t) => acc + t.quota, 0);
    const soldCount = existing.tiers.reduce((acc, t) => acc + t.soldCount, 0);

    const check = EventStateMachine.canTransition(existing.status, targetStatus, {
      totalQuota,
      soldCount,
    });
    if (!check.allowed) {
      throw new Error(check.reason);
    }

    existing.status = targetStatus;
    return this.repository.save(existing);
  }

  public async deleteOrCancel(id: string): Promise<{ action: 'deleted' | 'cancelled' }> {
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new Error(`Event ${id} not found`);
    }

    const soldCount = existing.tiers.reduce((acc, t) => acc + t.soldCount, 0);
    if (EventStateMachine.canHardDelete(existing.status, soldCount)) {
      await this.repository.deleteDraft(id);
      return { action: 'deleted' };
    }

    await this.quotaManager.releaseQuotas(id);
    await this.repository.softCancel(id);
    return { action: 'cancelled' };
  }
}
