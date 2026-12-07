import { EventStatus } from '../types/domain';

const ALLOWED_TRANSITIONS: Record<EventStatus, EventStatus[]> = {
  [EventStatus.DRAFT]: [EventStatus.ACTIVE],
  [EventStatus.ACTIVE]: [EventStatus.SOLD_OUT, EventStatus.CANCELLED, EventStatus.COMPLETED],
  [EventStatus.SOLD_OUT]: [EventStatus.CANCELLED, EventStatus.COMPLETED],
  [EventStatus.CANCELLED]: [],
  [EventStatus.COMPLETED]: [],
};

/**
 * State Pattern implementation matching the Event State Machine UML diagram.
 * Enforces guard conditions on status transitions and physical deletion rules (ADR-002).
 */
export class EventStateMachine {
  public static canTransition(
    fromStatus: EventStatus,
    toStatus: EventStatus,
    context: { totalQuota: number; soldCount: number }
  ): { allowed: boolean; reason?: string } {
    const allowedTargets = ALLOWED_TRANSITIONS[fromStatus] || [];
    if (!allowedTargets.includes(toStatus)) {
      return {
        allowed: false,
        reason: `Transition from ${fromStatus} to ${toStatus} is not permitted`,
      };
    }

    if (fromStatus === EventStatus.DRAFT && toStatus === EventStatus.ACTIVE) {
      if (context.totalQuota <= 0) {
        return { allowed: false, reason: 'Guard [quotas > 0] failed: cannot publish without ticket quotas' };
      }
    }

    if (fromStatus === EventStatus.ACTIVE && toStatus === EventStatus.SOLD_OUT) {
      if (context.soldCount < context.totalQuota) {
        return { allowed: false, reason: 'Guard [remaining == 0] failed: tickets are still available' };
      }
    }

    return { allowed: true };
  }

  public static canHardDelete(status: EventStatus, soldCount: number): boolean {
    return status === EventStatus.DRAFT && soldCount === 0;
  }
}
