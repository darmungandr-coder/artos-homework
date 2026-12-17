CREATE DATABASE production_db;
\connect production_db

-- One row per received message, repeated deliveries included.
CREATE TABLE received_message (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id    uuid NOT NULL,
  order_ids     uuid[] NOT NULL,
  received_at   timestamptz NOT NULL DEFAULT now(),
  processed_at  timestamptz,
  result        text CHECK (result IN ('processed', 'skipped', 'failed'))
);
CREATE INDEX ON received_message (request_id);

CREATE TYPE production_order_status AS ENUM ('planned', 'cancelled');

CREATE TABLE production_order (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id       uuid NOT NULL,
  order_item_id  uuid NOT NULL,
  product_id     uuid NOT NULL,
  quantity       integer NOT NULL,
  status         production_order_status NOT NULL DEFAULT 'planned',
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON production_order (order_id);
