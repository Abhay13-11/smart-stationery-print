
-- ROLES
CREATE TYPE public.app_role AS ENUM ('admin','operator');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own roles readable" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id);
$$;

-- SETTINGS
CREATE TABLE public.system_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.system_settings TO authenticated;
GRANT ALL ON public.system_settings TO service_role;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read settings" ON public.system_settings FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

INSERT INTO public.system_settings (key, value) VALUES
 ('store_name', '"College Stationery SmartPrint"'),
 ('currency', '"INR"'),
 ('max_file_mb', '20'),
 ('max_pages', '200'),
 ('max_copies', '20'),
 ('avg_job_seconds', '60'),
 ('file_retention_hours', '6'),
 ('printer_mode', '"MOCK"'),
 ('queue_paused', 'false'),
 ('payment_mode', '"DEV"');

-- PRICING
CREATE TABLE public.pricing_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  color_mode text NOT NULL CHECK (color_mode IN ('BW','COLOR')),
  duplex text NOT NULL CHECK (duplex IN ('SINGLE','DOUBLE')),
  price_per_unit numeric(10,2) NOT NULL CHECK (price_per_unit >= 0),
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (color_mode, duplex)
);
GRANT SELECT ON public.pricing_config TO authenticated;
GRANT ALL ON public.pricing_config TO service_role;
ALTER TABLE public.pricing_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read pricing" ON public.pricing_config FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
INSERT INTO public.pricing_config (color_mode, duplex, price_per_unit) VALUES
 ('BW','SINGLE',2.00),('BW','DOUBLE',3.00),('COLOR','SINGLE',10.00),('COLOR','DOUBLE',15.00);

-- PRINTERS
CREATE TABLE public.printers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  location text,
  status text NOT NULL DEFAULT 'OFFLINE' CHECK (status IN ('ONLINE','OFFLINE','ERROR','PAUSED')),
  mode text NOT NULL DEFAULT 'MOCK' CHECK (mode IN ('MOCK','REAL')),
  last_seen_at timestamptz,
  capabilities jsonb NOT NULL DEFAULT '{"color":true,"duplex":true}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.printers TO authenticated;
GRANT ALL ON public.printers TO service_role;
ALTER TABLE public.printers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read printers" ON public.printers FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
INSERT INTO public.printers (name, location, mode, is_active) VALUES ('Main Counter Printer','Stationery Desk','MOCK',true);

-- ORDERS
CREATE SEQUENCE public.order_seq;
CREATE SEQUENCE public.queue_seq;

CREATE TABLE public.print_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  access_token uuid NOT NULL DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'PAYMENT_PENDING'
    CHECK (status IN ('DRAFT','PAYMENT_PENDING','PAID','QUEUED','PROCESSING','PRINTING','COMPLETED','FAILED','CANCELLED','PAYMENT_FAILED','PAYMENT_EXPIRED')),
  total_amount numeric(10,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  retry_count int NOT NULL DEFAULT 0,
  failure_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  failed_at timestamptz
);
GRANT SELECT, UPDATE ON public.print_orders TO authenticated;
GRANT ALL ON public.print_orders TO service_role;
ALTER TABLE public.print_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read orders" ON public.print_orders FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE public.print_settings (
  order_id uuid PRIMARY KEY REFERENCES public.print_orders(id) ON DELETE CASCADE,
  orientation text NOT NULL CHECK (orientation IN ('PORTRAIT','LANDSCAPE')),
  color_mode text NOT NULL CHECK (color_mode IN ('BW','COLOR')),
  duplex text NOT NULL CHECK (duplex IN ('SINGLE','DOUBLE')),
  copies int NOT NULL CHECK (copies >= 1),
  page_range text NOT NULL DEFAULT 'ALL',
  page_count int NOT NULL CHECK (page_count >= 1),
  printable_pages int NOT NULL CHECK (printable_pages >= 1)
);
GRANT SELECT ON public.print_settings TO authenticated;
GRANT ALL ON public.print_settings TO service_role;
ALTER TABLE public.print_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read settings rows" ON public.print_settings FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE public.print_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.print_orders(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  original_name text NOT NULL,
  size_bytes bigint NOT NULL,
  page_count int NOT NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.print_files TO authenticated;
GRANT ALL ON public.print_files TO service_role;
ALTER TABLE public.print_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read files" ON public.print_files FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.print_orders(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'DEV',
  provider_order_id text,
  provider_payment_id text UNIQUE,
  amount numeric(10,2) NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SUCCESS','FAILED','EXPIRED')),
  raw_payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz
);
CREATE UNIQUE INDEX payments_one_success_per_order ON public.payments (order_id) WHERE status = 'SUCCESS';
GRANT SELECT ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read payments" ON public.payments FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE public.print_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.print_orders(id) ON DELETE CASCADE,
  queue_number bigint NOT NULL UNIQUE,
  printer_id uuid REFERENCES public.printers(id),
  status text NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED','PROCESSING','PRINTING','COMPLETED','FAILED','CANCELLED')),
  attempts int NOT NULL DEFAULT 0,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  processing_started_at timestamptz,
  completed_at timestamptz
);
GRANT SELECT ON public.print_queue TO authenticated;
GRANT ALL ON public.print_queue TO service_role;
ALTER TABLE public.print_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read queue" ON public.print_queue FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.print_orders(id) ON DELETE SET NULL,
  event text NOT NULL,
  actor text NOT NULL DEFAULT 'SYSTEM',
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_logs_created_idx ON public.activity_logs (created_at DESC);
GRANT SELECT ON public.activity_logs TO authenticated;
GRANT ALL ON public.activity_logs TO service_role;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read logs" ON public.activity_logs FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

-- ORDER NUMBER
CREATE OR REPLACE FUNCTION public.next_order_number()
RETURNS text LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS $$
  SELECT 'SP-' || to_char(now() at time zone 'utc', 'YYYYMMDD') || '-' || lpad(nextval('public.order_seq')::text, 5, '0');
$$;

-- ATOMIC: confirm payment + enqueue (idempotent)
CREATE OR REPLACE FUNCTION public.confirm_payment_and_enqueue(_order_id uuid, _provider text, _provider_payment_id text, _payload jsonb)
RETURNS TABLE (order_number text, queue_number bigint, status text)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o public.print_orders%ROWTYPE;
  q public.print_queue%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.print_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;

  SELECT * INTO q FROM public.print_queue WHERE order_id = _order_id;
  IF FOUND THEN
    RETURN QUERY SELECT o.order_number, q.queue_number, o.status;
    RETURN;
  END IF;

  INSERT INTO public.payments (order_id, provider, provider_payment_id, amount, status, raw_payload, verified_at)
  VALUES (_order_id, _provider, _provider_payment_id, o.total_amount, 'SUCCESS', _payload, now())
  ON CONFLICT (provider_payment_id) DO NOTHING;

  UPDATE public.print_orders SET status = 'QUEUED', paid_at = COALESCE(paid_at, now()) WHERE id = _order_id;

  INSERT INTO public.print_queue (order_id, queue_number)
  VALUES (_order_id, nextval('public.queue_seq'))
  RETURNING * INTO q;

  INSERT INTO public.activity_logs (order_id, event, actor, details)
  VALUES (_order_id, 'PAYMENT_SUCCESSFUL', 'SYSTEM', jsonb_build_object('provider', _provider)),
         (_order_id, 'ADDED_TO_QUEUE', 'SYSTEM', jsonb_build_object('queue_number', q.queue_number));

  RETURN QUERY SELECT o.order_number, q.queue_number, 'QUEUED'::text;
END;
$$;

-- ATOMIC FIFO CLAIM
CREATE OR REPLACE FUNCTION public.claim_next_job(_printer_id uuid)
RETURNS TABLE (queue_id uuid, order_id uuid, order_number text, storage_path text,
               orientation text, color_mode text, duplex text, copies int, page_range text)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  paused boolean;
  cand public.print_queue%ROWTYPE;
BEGIN
  SELECT (value)::text = 'true' INTO paused FROM public.system_settings WHERE key = 'queue_paused';
  IF paused THEN RETURN; END IF;

  SELECT * INTO cand FROM public.print_queue
   WHERE status IN ('QUEUED','FAILED')
   ORDER BY queue_number ASC
   LIMIT 1
   FOR UPDATE SKIP LOCKED;

  IF NOT FOUND THEN RETURN; END IF;
  -- strict FIFO: a failed head-of-line job blocks later jobs until admin retries it
  IF cand.status = 'FAILED' THEN RETURN; END IF;

  UPDATE public.print_queue
     SET status = 'PROCESSING', printer_id = _printer_id, attempts = attempts + 1,
         processing_started_at = now()
   WHERE id = cand.id;

  UPDATE public.print_orders SET status = 'PROCESSING', started_at = COALESCE(started_at, now())
   WHERE id = cand.order_id;

  INSERT INTO public.activity_logs (order_id, event, actor) VALUES (cand.order_id, 'PRINT_CLAIMED', 'AGENT');

  RETURN QUERY
  SELECT cand.id, o.id, o.order_number, f.storage_path, s.orientation, s.color_mode, s.duplex, s.copies, s.page_range
    FROM public.print_orders o
    JOIN public.print_settings s ON s.order_id = o.id
    JOIN public.print_files f ON f.order_id = o.id
   WHERE o.id = cand.order_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.report_job_status(_queue_id uuid, _status text, _error text)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE q public.print_queue%ROWTYPE;
BEGIN
  SELECT * INTO q FROM public.print_queue WHERE id = _queue_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'QUEUE_JOB_NOT_FOUND'; END IF;
  IF q.status IN ('COMPLETED','CANCELLED') THEN RETURN; END IF;

  IF _status = 'PRINTING' THEN
    UPDATE public.print_queue SET status = 'PRINTING' WHERE id = _queue_id;
    UPDATE public.print_orders SET status = 'PRINTING' WHERE id = q.order_id;
    INSERT INTO public.activity_logs (order_id, event, actor) VALUES (q.order_id, 'PRINT_STARTED', 'AGENT');
  ELSIF _status = 'COMPLETED' THEN
    UPDATE public.print_queue SET status = 'COMPLETED', completed_at = now() WHERE id = _queue_id;
    UPDATE public.print_orders SET status = 'COMPLETED', completed_at = now() WHERE id = q.order_id;
    INSERT INTO public.activity_logs (order_id, event, actor) VALUES (q.order_id, 'PRINT_COMPLETED', 'AGENT');
  ELSIF _status = 'FAILED' THEN
    UPDATE public.print_queue SET status = 'FAILED', last_error = _error WHERE id = _queue_id;
    UPDATE public.print_orders SET status = 'FAILED', failed_at = now(), failure_reason = _error WHERE id = q.order_id;
    INSERT INTO public.activity_logs (order_id, event, actor, details)
      VALUES (q.order_id, 'PRINT_FAILED', 'AGENT', jsonb_build_object('error', _error));
  ELSE
    RAISE EXCEPTION 'INVALID_STATUS';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.queue_position(_order_id uuid)
RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COUNT(*)::int FROM public.print_queue q
   WHERE q.status IN ('QUEUED','PROCESSING','PRINTING','FAILED')
     AND q.queue_number <= COALESCE((SELECT queue_number FROM public.print_queue WHERE order_id = _order_id), 0)
$$;
