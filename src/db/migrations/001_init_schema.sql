-- EventPulse Dashboard: Initial PostgreSQL Relational Schema
-- Matches SDD VIEW-03, ADR-001, ADR-002 and Class Diagram

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE event_status AS ENUM (
  'DRAFT',
  'ACTIVE',
  'SOLD_OUT',
  'CANCELLED',
  'COMPLETED'
);

CREATE TYPE ticket_tier_type AS ENUM (
  'VIP',
  'STANDARD'
);

CREATE TYPE discount_type AS ENUM (
  'PERCENT',
  'FIXED'
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  full_name VARCHAR(255) NOT NULL,
  role VARCHAR(32) NOT NULL CHECK (role IN ('ORGANIZER', 'ADMIN')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title VARCHAR(255) NOT NULL CHECK (length(trim(title)) > 0),
  event_date TIMESTAMPTZ NOT NULL,
  venue VARCHAR(255) NOT NULL CHECK (length(trim(venue)) > 0),
  total_capacity INTEGER NOT NULL CHECK (total_capacity > 0),
  status event_status NOT NULL DEFAULT 'DRAFT',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ticket_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  tier_type ticket_tier_type NOT NULL,
  price NUMERIC(12, 2) NOT NULL CHECK (price > 0),
  quota INTEGER NOT NULL CHECK (quota > 0),
  sold_count INTEGER NOT NULL DEFAULT 0 CHECK (sold_count >= 0 AND sold_count <= quota),
  UNIQUE (event_id, tier_type)
);

CREATE TABLE IF NOT EXISTS promo_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(64) NOT NULL UNIQUE,
  discount_type discount_type NOT NULL,
  discount_value NUMERIC(12, 2) NOT NULL CHECK (discount_value > 0),
  valid_until TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sales_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  tier_id UUID NOT NULL REFERENCES ticket_tiers(id) ON DELETE RESTRICT,
  promo_code_id UUID REFERENCES promo_codes(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  final_amount NUMERIC(12, 2) NOT NULL CHECK (final_amount >= 0),
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for Sales Summary Table & Filtering (SR-NFR-01)
CREATE INDEX IF NOT EXISTS idx_events_status_date ON events(status, event_date);
CREATE INDEX IF NOT EXISTS idx_ticket_tiers_event_id ON ticket_tiers(event_id);
CREATE INDEX IF NOT EXISTS idx_sales_records_event_id ON sales_records(event_id);
CREATE INDEX IF NOT EXISTS idx_sales_records_tier_id ON sales_records(tier_id);
CREATE INDEX IF NOT EXISTS idx_promo_codes_code_active ON promo_codes(code) WHERE is_active = TRUE;

-- Trigger function to enforce VIP + Standard quota <= total_capacity and price_vip >= price_standard
CREATE OR REPLACE FUNCTION validate_ticket_tiers_constraints()
RETURNS TRIGGER AS $$
DECLARE
  v_capacity INTEGER;
  v_total_quota INTEGER;
  v_vip_price NUMERIC(12, 2);
  v_std_price NUMERIC(12, 2);
BEGIN
  SELECT total_capacity INTO v_capacity FROM events WHERE id = NEW.event_id;

  SELECT COALESCE(SUM(quota), 0) INTO v_total_quota
  FROM ticket_tiers
  WHERE event_id = NEW.event_id;

  IF v_total_quota > v_capacity THEN
    RAISE EXCEPTION 'Sum of ticket quotas (%) exceeds event capacity (%)', v_total_quota, v_capacity;
  END IF;

  SELECT price INTO v_vip_price FROM ticket_tiers WHERE event_id = NEW.event_id AND tier_type = 'VIP';
  SELECT price INTO v_std_price FROM ticket_tiers WHERE event_id = NEW.event_id AND tier_type = 'STANDARD';

  IF v_vip_price IS NOT NULL AND v_std_price IS NOT NULL AND v_vip_price < v_std_price THEN
    RAISE EXCEPTION 'VIP price (%) must be >= Standard price (%)', v_vip_price, v_std_price;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_ticket_tiers ON ticket_tiers;
CREATE CONSTRAINT TRIGGER trg_validate_ticket_tiers
AFTER INSERT OR UPDATE ON ticket_tiers
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION validate_ticket_tiers_constraints();
