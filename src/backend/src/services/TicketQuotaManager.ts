import { Pool, PoolClient } from 'pg';
import { IQuotaManager, SalesRecord, TierType, DiscountType } from '../types/domain';

/**
 * Transactional manager for VIP/Standard ticket quotas and promo code application.
 * Uses PostgreSQL SERIALIZABLE transactions and row-level SELECT ... FOR UPDATE locks
 * to prevent race conditions and overbooking (ADR-001, VIEW-003).
 */
export class TicketQuotaManager implements IQuotaManager {
  constructor(private readonly pool: Pool) {}

  public async reserveTickets(
    eventId: string,
    tierType: TierType,
    qty: number,
    promoCode?: string
  ): Promise<SalesRecord> {
    if (qty <= 0) {
      throw new Error('Ticket quantity must be strictly positive');
    }

    const client: PoolClient = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET TRANSACTION ISOLATION LEVEL SERIALIZABLE');

      // Lock the event row and requested ticket tier row for update
      const eventRes = await client.query<{ status: string }>(
        `SELECT status FROM events WHERE id = $1 FOR UPDATE`,
        [eventId]
      );
      if (eventRes.rowCount === 0) {
        throw new Error(`Event ${eventId} not found`);
      }
      if (eventRes.rows[0].status !== 'ACTIVE') {
        throw new Error(`Tickets cannot be reserved for event in status ${eventRes.rows[0].status}`);
      }

      const tierRes = await client.query<{
        id: string;
        price: string;
        quota: number;
        sold_count: number;
      }>(
        `SELECT id, price, quota, sold_count
         FROM ticket_tiers
         WHERE event_id = $1 AND tier_type = $2
         FOR UPDATE`,
        [eventId, tierType]
      );

      if (tierRes.rowCount === 0) {
        throw new Error(`Ticket tier ${tierType} not configured for event ${eventId}`);
      }

      const tier = tierRes.rows[0];
      const remaining = tier.quota - tier.sold_count;
      if (qty > remaining) {
        throw new Error(`Overbooking prevented: requested ${qty}, remaining ${remaining}`);
      }

      let unitPrice = Number(tier.price);
      let promoId: string | null = null;

      if (promoCode) {
        const promoRes = await client.query<{
          id: string;
          discount_type: DiscountType;
          discount_value: string;
          valid_until: Date;
          is_active: boolean;
        }>(
          `SELECT id, discount_type, discount_value, valid_until, is_active
           FROM promo_codes
           WHERE code = $1`,
          [promoCode.trim().toUpperCase()]
        );

        if (promoRes.rowCount === 0) {
          throw new Error(`Promo code ${promoCode} not found`);
        }
        const promo = promoRes.rows[0];
        if (!promo.is_active || new Date(promo.valid_until) < new Date()) {
          throw new Error(`Promo code ${promoCode} is inactive or expired`);
        }

        promoId = promo.id;
        const discountVal = Number(promo.discount_value);
        if (promo.discount_type === DiscountType.PERCENT) {
          unitPrice = Math.max(0, unitPrice * (1 - discountVal / 100));
        } else {
          unitPrice = Math.max(0, unitPrice - discountVal);
        }
      }

      const finalAmount = Number((unitPrice * qty).toFixed(2));

      await client.query(
        `UPDATE ticket_tiers SET sold_count = sold_count + $1 WHERE id = $2`,
        [qty, tier.id]
      );

      const saleRes = await client.query<{
        id: string;
        event_id: string;
        tier_id: string;
        promo_code_id: string | null;
        quantity: number;
        final_amount: string;
        purchased_at: Date;
      }>(
        `INSERT INTO sales_records (event_id, tier_id, promo_code_id, quantity, final_amount)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [eventId, tier.id, promoId, qty, finalAmount]
      );

      // Automatically transition to SOLD_OUT if all tiers have zero remaining capacity
      const remRes = await client.query<{ total_remaining: string }>(
        `SELECT COALESCE(SUM(quota - sold_count), 0) AS total_remaining
         FROM ticket_tiers
         WHERE event_id = $1`,
        [eventId]
      );
      if (Number(remRes.rows[0].total_remaining) === 0) {
        await client.query(`UPDATE events SET status = 'SOLD_OUT', updated_at = NOW() WHERE id = $1`, [
          eventId,
        ]);
      }

      await client.query('COMMIT');

      const row = saleRes.rows[0];
      return {
        id: row.id,
        eventId: row.event_id,
        tierId: row.tier_id,
        promoCodeId: row.promo_code_id,
        quantity: row.quantity,
        finalAmount: Number(row.final_amount),
        purchasedAt: row.purchased_at,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  public async releaseQuotas(eventId: string): Promise<void> {
    await this.pool.query(
      `UPDATE events SET status = 'CANCELLED', updated_at = NOW() WHERE id = $1`,
      [eventId]
    );
  }
}
