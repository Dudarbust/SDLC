import { Pool } from 'pg';
import {
  EventEntity,
  EventFilterDTO,
  EventStatus,
  IEventRepository,
  TierType,
} from '../types/domain';

export class PostgresEventRepository implements IEventRepository {
  constructor(private readonly pool: Pool) {}

  public async findById(id: string): Promise<EventEntity | null> {
    const eventRes = await this.pool.query(
      `SELECT id, organizer_id, title, event_date, venue, total_capacity, status, created_at
       FROM events WHERE id = $1`,
      [id]
    );
    if (eventRes.rowCount === 0) {
      return null;
    }

    const tierRes = await this.pool.query(
      `SELECT id, event_id, tier_type, price, quota, sold_count
       FROM ticket_tiers WHERE event_id = $1`,
      [id]
    );

    const row = eventRes.rows[0];
    return {
      id: row.id,
      organizerId: row.organizer_id,
      title: row.title,
      eventDate: new Date(row.event_date),
      venue: row.venue,
      totalCapacity: row.total_capacity,
      status: row.status as EventStatus,
      createdAt: new Date(row.created_at),
      tiers: tierRes.rows.map((t) => ({
        id: t.id,
        eventId: t.event_id,
        tierType: t.tier_type as TierType,
        price: Number(t.price),
        quota: t.quota,
        soldCount: t.sold_count,
      })),
    };
  }

  public async findAll(filter: EventFilterDTO): Promise<EventEntity[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter.status && filter.status !== 'ALL') {
      params.push(filter.status);
      conditions.push(`e.status = $${params.length}`);
    }
    if (filter.search) {
      params.push(`%${filter.search.trim()}%`);
      conditions.push(`(e.title ILIKE $${params.length} OR e.venue ILIKE $${params.length})`);
    }
    if (filter.dateFrom) {
      params.push(filter.dateFrom);
      conditions.push(`e.event_date >= $${params.length}`);
    }
    if (filter.dateTo) {
      params.push(filter.dateTo);
      conditions.push(`e.event_date <= $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.pool.query(
      `SELECT e.id, e.organizer_id, e.title, e.event_date, e.venue, e.total_capacity, e.status, e.created_at,
              COALESCE(json_agg(json_build_object(
                'id', t.id, 'eventId', t.event_id, 'tierType', t.tier_type,
                'price', t.price, 'quota', t.quota, 'soldCount', t.sold_count
              )) FILTER (WHERE t.id IS NOT NULL), '[]') AS tiers
       FROM events e
       LEFT JOIN ticket_tiers t ON t.event_id = e.id
       ${whereClause}
       GROUP BY e.id
       ORDER BY e.event_date ASC`,
      params
    );

    return res.rows.map((row) => ({
      id: row.id,
      organizerId: row.organizer_id,
      title: row.title,
      eventDate: new Date(row.event_date),
      venue: row.venue,
      totalCapacity: row.total_capacity,
      status: row.status as EventStatus,
      createdAt: new Date(row.created_at),
      tiers: row.tiers,
    }));
  }

  public async save(event: EventEntity): Promise<EventEntity> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      let eventId = event.id;
      if (!eventId) {
        const insertEvent = await client.query<{ id: string }>(
          `INSERT INTO events (organizer_id, title, event_date, venue, total_capacity, status)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id`,
          [
            event.organizerId,
            event.title,
            event.eventDate,
            event.venue,
            event.totalCapacity,
            event.status,
          ]
        );
        eventId = insertEvent.rows[0].id;

        for (const tier of event.tiers) {
          await client.query(
            `INSERT INTO ticket_tiers (event_id, tier_type, price, quota, sold_count)
             VALUES ($1, $2, $3, $4, $5)`,
            [eventId, tier.tierType, tier.price, tier.quota, tier.soldCount]
          );
        }
      } else {
        await client.query(
          `UPDATE events
           SET title = $1, event_date = $2, venue = $3, total_capacity = $4, status = $5, updated_at = NOW()
           WHERE id = $6`,
          [event.title, event.eventDate, event.venue, event.totalCapacity, event.status, eventId]
        );
      }

      await client.query('COMMIT');
      const saved = await this.findById(eventId);
      if (!saved) {
        throw new Error('Failed to reload saved event');
      }
      return saved;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  public async deleteDraft(id: string): Promise<void> {
    await this.pool.query(`DELETE FROM events WHERE id = $1 AND status = 'DRAFT'`, [id]);
  }

  public async softCancel(id: string): Promise<void> {
    await this.pool.query(
      `UPDATE events SET status = 'CANCELLED', updated_at = NOW() WHERE id = $1`,
      [id]
    );
  }
}
