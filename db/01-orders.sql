CREATE DATABASE orders_db;
\connect orders_db

CREATE TABLE customer (
  id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code  text NOT NULL UNIQUE,
  name  text NOT NULL
);

CREATE TABLE product_category (
  id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name  text NOT NULL UNIQUE
);

CREATE TABLE product (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku          text NOT NULL UNIQUE,
  name         text NOT NULL,
  category_id  uuid NOT NULL REFERENCES product_category (id),
  is_active    boolean NOT NULL DEFAULT true
);

CREATE TYPE order_status AS ENUM ('draft', 'confirmed', 'cancelled');

CREATE SEQUENCE order_number_seq START 1001;

CREATE TABLE customer_order (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number         text NOT NULL UNIQUE DEFAULT 'OB-' || lpad(nextval('order_number_seq')::text, 6, '0'),
  customer_id    uuid NOT NULL REFERENCES customer (id),
  status         order_status NOT NULL DEFAULT 'draft',
  delivery_date  date NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE customer_order_item (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    uuid NOT NULL REFERENCES customer_order (id) ON DELETE CASCADE,
  position    integer NOT NULL,
  product_id  uuid NOT NULL REFERENCES product (id),
  quantity    integer NOT NULL CHECK (quantity > 0),
  UNIQUE (order_id, position)
);

CREATE TYPE change_event_status AS ENUM ('pending', 'sending', 'sent', 'expired');

-- The queue: one row per change that production has to hear about.
CREATE TABLE change_event (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id        uuid NOT NULL,
  status           change_event_status NOT NULL DEFAULT 'pending',
  message_id       uuid,
  attempts         integer NOT NULL DEFAULT 0,
  next_attempt_at  timestamptz NOT NULL DEFAULT now(),
  error            text,
  sent_at          timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON change_event (status, next_attempt_at);
CREATE INDEX ON change_event (entity_id);
