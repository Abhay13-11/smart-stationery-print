-- ============================================================================
-- SMART STATIONERY & PRINT MANAGEMENT SYSTEM — CORE DATABASE EXTENSION
-- ============================================================================

-- 1. EXTEND APP ROLES
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'student';

-- 2. USER PROFILES
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text,
  phone text,
  student_id text,
  department text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON public.user_profiles TO authenticated;
GRANT ALL ON public.user_profiles TO service_role;

DROP POLICY IF EXISTS "Users can read own profile" ON public.user_profiles;
CREATE POLICY "Users can read own profile" ON public.user_profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.user_profiles;
CREATE POLICY "Users can update own profile" ON public.user_profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "Staff can read all profiles" ON public.user_profiles;
CREATE POLICY "Staff can read all profiles" ON public.user_profiles
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

-- Automatically create profile on auth signup trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.user_profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', '')
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email;

  -- Default role: student if not exists
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'student'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. LINK PRINT ORDERS TO USER (OPTIONAL FOR GUEST, BUT PREFERRED FOR STUDENTS)
ALTER TABLE public.print_orders ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS print_orders_user_idx ON public.print_orders(user_id);

-- Policy to allow students to read their own print orders
DROP POLICY IF EXISTS "Students can read own print orders" ON public.print_orders;
CREATE POLICY "Students can read own print orders" ON public.print_orders
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- 4. STATIONERY CATALOGUE & INVENTORY
CREATE TABLE IF NOT EXISTS public.stationery_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  icon text DEFAULT 'Package',
  display_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.stationery_categories ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.stationery_categories TO anon, authenticated;
GRANT ALL ON public.stationery_categories TO service_role;
DROP POLICY IF EXISTS "Public can view active categories" ON public.stationery_categories;
CREATE POLICY "Public can view active categories" ON public.stationery_categories
  FOR SELECT USING (is_active = true OR (auth.role() = 'authenticated' AND public.is_staff(auth.uid())));

CREATE TABLE IF NOT EXISTS public.stationery_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES public.stationery_categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  sku text UNIQUE,
  base_price numeric(10,2) NOT NULL CHECK (base_price >= 0),
  image_url text,
  stock_quantity int NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  low_stock_threshold int NOT NULL DEFAULT 5,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS stationery_products_cat_idx ON public.stationery_products(category_id);
ALTER TABLE public.stationery_products ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.stationery_products TO anon, authenticated;
GRANT ALL ON public.stationery_products TO service_role;
DROP POLICY IF EXISTS "Public can view active products" ON public.stationery_products;
CREATE POLICY "Public can view active products" ON public.stationery_products
  FOR SELECT USING (is_active = true OR (auth.role() = 'authenticated' AND public.is_staff(auth.uid())));

CREATE TABLE IF NOT EXISTS public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.stationery_products(id) ON DELETE CASCADE,
  title text NOT NULL,
  sku text,
  price numeric(10,2) NOT NULL CHECK (price >= 0),
  stock_quantity int NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_variants_prod_idx ON public.product_variants(product_id);
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.product_variants TO anon, authenticated;
GRANT ALL ON public.product_variants TO service_role;
DROP POLICY IF EXISTS "Public can view active variants" ON public.product_variants;
CREATE POLICY "Public can view active variants" ON public.product_variants
  FOR SELECT USING (is_active = true OR (auth.role() = 'authenticated' AND public.is_staff(auth.uid())));

-- 5. INVENTORY TRANSACTIONS
CREATE TABLE IF NOT EXISTS public.inventory_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.stationery_products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  change_type text NOT NULL CHECK (change_type IN ('PURCHASE', 'SALE', 'ADJUSTMENT', 'RESTOCK', 'DAMAGE', 'RETURN')),
  quantity_change int NOT NULL,
  previous_stock int NOT NULL,
  new_stock int NOT NULL,
  reason text,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS inv_trans_prod_idx ON public.inventory_transactions(product_id);
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.inventory_transactions TO authenticated;
GRANT ALL ON public.inventory_transactions TO service_role;
DROP POLICY IF EXISTS "Staff read inventory transactions" ON public.inventory_transactions;
CREATE POLICY "Staff read inventory transactions" ON public.inventory_transactions
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

-- 6. STATIONERY ORDERS
CREATE SEQUENCE IF NOT EXISTS public.stationery_order_seq;

CREATE TABLE IF NOT EXISTS public.stationery_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  access_token uuid NOT NULL DEFAULT gen_random_uuid(),
  customer_name text NOT NULL,
  customer_phone text,
  customer_email text,
  status text NOT NULL DEFAULT 'PENDING_PAYMENT'
    CHECK (status IN ('PENDING_PAYMENT', 'PAID', 'CONFIRMED', 'PROCESSING', 'READY_FOR_PICKUP', 'COMPLETED', 'CANCELLED', 'PAYMENT_FAILED')),
  subtotal numeric(10,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax_amount numeric(10,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount numeric(10,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  currency text NOT NULL DEFAULT 'INR',
  pickup_notes text,
  paid_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS stationery_orders_user_idx ON public.stationery_orders(user_id);
ALTER TABLE public.stationery_orders ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.stationery_orders TO authenticated;
GRANT ALL ON public.stationery_orders TO service_role;

DROP POLICY IF EXISTS "Users can read own stationery orders" ON public.stationery_orders;
CREATE POLICY "Users can read own stationery orders" ON public.stationery_orders
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.is_staff(auth.uid()));

CREATE TABLE IF NOT EXISTS public.stationery_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.stationery_orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.stationery_products(id) ON DELETE RESTRICT,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  product_name text NOT NULL,
  variant_title text,
  unit_price numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  quantity int NOT NULL CHECK (quantity >= 1),
  total_price numeric(10,2) NOT NULL CHECK (total_price >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS stationery_items_order_idx ON public.stationery_order_items(order_id);
ALTER TABLE public.stationery_order_items ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.stationery_order_items TO authenticated;
GRANT ALL ON public.stationery_order_items TO service_role;
DROP POLICY IF EXISTS "Read stationery items" ON public.stationery_order_items;
CREATE POLICY "Read stationery items" ON public.stationery_order_items
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.stationery_orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_staff(auth.uid())))
  );

-- 7. ORDER STATUS HISTORY
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_type text NOT NULL CHECK (order_type IN ('PRINT', 'STATIONERY')),
  order_id uuid NOT NULL,
  previous_status text,
  new_status text NOT NULL,
  actor text NOT NULL DEFAULT 'SYSTEM',
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS order_status_hist_idx ON public.order_status_history(order_type, order_id);
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.order_status_history TO authenticated;
GRANT ALL ON public.order_status_history TO service_role;
DROP POLICY IF EXISTS "Staff read order status history" ON public.order_status_history;
CREATE POLICY "Staff read order status history" ON public.order_status_history
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

-- 8. PAYMENT WEBHOOKS (RAZORPAY IDEMPOTENCY)
CREATE TABLE IF NOT EXISTS public.payment_webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL DEFAULT 'RAZORPAY',
  event_id text UNIQUE NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  processed boolean NOT NULL DEFAULT false,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);

ALTER TABLE public.payment_webhooks ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.payment_webhooks TO service_role;

-- 9. PRINTER HEARTBEATS (HISTORICAL LOGS)
CREATE TABLE IF NOT EXISTS public.printer_heartbeats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  printer_id uuid NOT NULL REFERENCES public.printers(id) ON DELETE CASCADE,
  status text NOT NULL,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS printer_hb_idx ON public.printer_heartbeats(printer_id, created_at DESC);
ALTER TABLE public.printer_heartbeats ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.printer_heartbeats TO authenticated;
GRANT ALL ON public.printer_heartbeats TO service_role;
DROP POLICY IF EXISTS "Staff read heartbeats" ON public.printer_heartbeats;
CREATE POLICY "Staff read heartbeats" ON public.printer_heartbeats
  FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));

-- 10. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL DEFAULT 'INFO' CHECK (type IN ('INFO', 'SUCCESS', 'WARNING', 'ERROR')),
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notifications_user_idx ON public.notifications(user_id, is_read);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
DROP POLICY IF EXISTS "Users can read own notifications" ON public.notifications;
CREATE POLICY "Users can read own notifications" ON public.notifications
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.is_staff(auth.uid()));
DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
CREATE POLICY "Users can update own notifications" ON public.notifications
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- ============================================================================
-- RPC FUNCTIONS
-- ============================================================================

-- Next Stationery Order Number
CREATE OR REPLACE FUNCTION public.next_stationery_order_number()
RETURNS text LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS $$
  SELECT 'SO-' || to_char(now() at time zone 'utc', 'YYYYMMDD') || '-' || lpad(nextval('public.stationery_order_seq')::text, 5, '0');
$$;

-- Create Stationery Order (Transaction-safe)
CREATE OR REPLACE FUNCTION public.create_stationery_order(
  _user_id uuid,
  _customer_name text,
  _customer_phone text,
  _customer_email text,
  _items jsonb,
  _pickup_notes text
)
RETURNS TABLE (
  order_id uuid,
  order_number text,
  access_token uuid,
  total_amount numeric(10,2),
  currency text
)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_order_id uuid;
  v_order_number text;
  v_access_token uuid := gen_random_uuid();
  v_subtotal numeric(10,2) := 0;
  v_item jsonb;
  v_product public.stationery_products%ROWTYPE;
  v_variant public.product_variants%ROWTYPE;
  v_unit_price numeric(10,2);
  v_item_total numeric(10,2);
  v_qty int;
BEGIN
  v_order_number := public.next_stationery_order_number();

  -- First pass: compute subtotal and verify stock availability
  FOR v_item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    v_qty := (v_item->>'quantity')::int;
    IF v_qty <= 0 THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;

    IF (v_item->>'variant_id') IS NOT NULL AND (v_item->>'variant_id') <> '' THEN
      SELECT * INTO v_variant FROM public.product_variants WHERE id = (v_item->>'variant_id')::uuid FOR SHARE;
      IF NOT FOUND THEN RAISE EXCEPTION 'VARIANT_NOT_FOUND'; END IF;
      IF v_variant.stock_quantity < v_qty THEN
        RAISE EXCEPTION 'INSUFFICIENT_STOCK: %', v_variant.title;
      END IF;
      v_unit_price := v_variant.price;
    ELSE
      SELECT * INTO v_product FROM public.stationery_products WHERE id = (v_item->>'product_id')::uuid FOR SHARE;
      IF NOT FOUND THEN RAISE EXCEPTION 'PRODUCT_NOT_FOUND'; END IF;
      IF v_product.stock_quantity < v_qty THEN
        RAISE EXCEPTION 'INSUFFICIENT_STOCK: %', v_product.name;
      END IF;
      v_unit_price := v_product.base_price;
    END IF;

    v_item_total := v_unit_price * v_qty;
    v_subtotal := v_subtotal + v_item_total;
  END LOOP;

  INSERT INTO public.stationery_orders (
    order_number, user_id, access_token, customer_name, customer_phone, customer_email,
    status, subtotal, tax_amount, total_amount, currency, pickup_notes
  ) VALUES (
    v_order_number, _user_id, v_access_token, _customer_name, _customer_phone, _customer_email,
    'PENDING_PAYMENT', v_subtotal, 0.00, v_subtotal, 'INR', _pickup_notes
  ) RETURNING id INTO v_order_id;

  -- Second pass: insert items
  FOR v_item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    v_qty := (v_item->>'quantity')::int;

    IF (v_item->>'variant_id') IS NOT NULL AND (v_item->>'variant_id') <> '' THEN
      SELECT * INTO v_variant FROM public.product_variants WHERE id = (v_item->>'variant_id')::uuid;
      SELECT * INTO v_product FROM public.stationery_products WHERE id = v_variant.product_id;
      v_unit_price := v_variant.price;

      INSERT INTO public.stationery_order_items (
        order_id, product_id, variant_id, product_name, variant_title, unit_price, quantity, total_price
      ) VALUES (
        v_order_id, v_product.id, v_variant.id, v_product.name, v_variant.title, v_unit_price, v_qty, v_unit_price * v_qty
      );
    ELSE
      SELECT * INTO v_product FROM public.stationery_products WHERE id = (v_item->>'product_id')::uuid;
      v_unit_price := v_product.base_price;

      INSERT INTO public.stationery_order_items (
        order_id, product_id, variant_id, product_name, variant_title, unit_price, quantity, total_price
      ) VALUES (
        v_order_id, v_product.id, NULL, v_product.name, NULL, v_unit_price, v_qty, v_unit_price * v_qty
      );
    END IF;
  END LOOP;

  INSERT INTO public.order_status_history (order_type, order_id, previous_status, new_status, actor, notes)
  VALUES ('STATIONERY', v_order_id, NULL, 'PENDING_PAYMENT', 'STUDENT', 'Stationery order created');

  RETURN QUERY SELECT v_order_id, v_order_number, v_access_token, v_subtotal, 'INR'::text;
END;
$$;

-- Confirm Stationery Payment & Deduct Inventory (Transaction-Safe)
CREATE OR REPLACE FUNCTION public.confirm_stationery_payment(
  _order_id uuid,
  _provider text,
  _provider_payment_id text,
  _payload jsonb
)
RETURNS TABLE (order_number text, status text)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_order public.stationery_orders%ROWTYPE;
  v_item public.stationery_order_items%ROWTYPE;
  v_cur_stock int;
BEGIN
  SELECT * INTO v_order FROM public.stationery_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;

  IF v_order.status IN ('PAID', 'CONFIRMED', 'PROCESSING', 'READY_FOR_PICKUP', 'COMPLETED') THEN
    RETURN QUERY SELECT v_order.order_number, v_order.status;
    RETURN;
  END IF;

  -- Insert payment record
  INSERT INTO public.payments (order_id, provider, provider_payment_id, amount, status, raw_payload, verified_at)
  VALUES (_order_id, _provider, _provider_payment_id, v_order.total_amount, 'SUCCESS', _payload, now())
  ON CONFLICT (provider_payment_id) DO NOTHING;

  -- Decrement stock and record inventory transaction for each item
  FOR v_item IN SELECT * FROM public.stationery_order_items WHERE order_id = _order_id LOOP
    IF v_item.variant_id IS NOT NULL THEN
      SELECT stock_quantity INTO v_cur_stock FROM public.product_variants WHERE id = v_item.variant_id FOR UPDATE;
      UPDATE public.product_variants
         SET stock_quantity = GREATEST(0, stock_quantity - v_item.quantity), updated_at = now()
       WHERE id = v_item.variant_id;

      INSERT INTO public.inventory_transactions (
        product_id, variant_id, change_type, quantity_change, previous_stock, new_stock, reason
      ) VALUES (
        v_item.product_id, v_item.variant_id, 'SALE', -v_item.quantity, v_cur_stock, GREATEST(0, v_cur_stock - v_item.quantity),
        'Order ' || v_order.order_number
      );
    ELSE
      SELECT stock_quantity INTO v_cur_stock FROM public.stationery_products WHERE id = v_item.product_id FOR UPDATE;
      UPDATE public.stationery_products
         SET stock_quantity = GREATEST(0, stock_quantity - v_item.quantity), updated_at = now()
       WHERE id = v_item.product_id;

      INSERT INTO public.inventory_transactions (
        product_id, variant_id, change_type, quantity_change, previous_stock, new_stock, reason
      ) VALUES (
        v_item.product_id, NULL, 'SALE', -v_item.quantity, v_cur_stock, GREATEST(0, v_cur_stock - v_item.quantity),
        'Order ' || v_order.order_number
      );
    END IF;
  END LOOP;

  UPDATE public.stationery_orders
     SET status = 'PAID', paid_at = now(), updated_at = now()
   WHERE id = _order_id;

  INSERT INTO public.order_status_history (order_type, order_id, previous_status, new_status, actor, notes)
  VALUES ('STATIONERY', _order_id, v_order.status, 'PAID', 'SYSTEM', 'Payment confirmed via ' || _provider);

  RETURN QUERY SELECT v_order.order_number, 'PAID'::text;
END;
$$;

-- Confirm Counter / Cash Payment (Admin Workflow)
CREATE OR REPLACE FUNCTION public.confirm_counter_payment(
  _order_type text,
  _order_id uuid,
  _staff_id uuid,
  _notes text
)
RETURNS TABLE (order_number text, new_status text)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_staff(_staff_id) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF _order_type = 'PRINT' THEN
    PERFORM public.confirm_payment_and_enqueue(
      _order_id,
      'CASH_COUNTER',
      'cash_' || _order_id || '_' || extract(epoch from now())::bigint,
      jsonb_build_object('staff_id', _staff_id, 'notes', _notes)
    );
    INSERT INTO public.activity_logs (order_id, event, actor, details)
    VALUES (_order_id, 'COUNTER_CASH_PAID', 'STAFF', jsonb_build_object('staff_id', _staff_id, 'notes', _notes));

    RETURN QUERY SELECT p.order_number, p.status FROM public.print_orders p WHERE p.id = _order_id;
  ELSIF _order_type = 'STATIONERY' THEN
    PERFORM public.confirm_stationery_payment(
      _order_id,
      'CASH_COUNTER',
      'cash_st_' || _order_id || '_' || extract(epoch from now())::bigint,
      jsonb_build_object('staff_id', _staff_id, 'notes', _notes)
    );
    INSERT INTO public.order_status_history (order_type, order_id, previous_status, new_status, actor, notes)
    VALUES ('STATIONERY', _order_id, 'PENDING_PAYMENT', 'PAID', 'STAFF', 'Counter cash payment accepted');

    RETURN QUERY SELECT s.order_number, s.status FROM public.stationery_orders s WHERE s.id = _order_id;
  ELSE
    RAISE EXCEPTION 'INVALID_ORDER_TYPE';
  END IF;
END;
$$;

-- Permissions on new functions
GRANT EXECUTE ON FUNCTION public.next_stationery_order_number() TO service_role;
GRANT EXECUTE ON FUNCTION public.create_stationery_order(uuid,text,text,text,jsonb,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.confirm_stationery_payment(uuid,text,text,jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.confirm_counter_payment(text,uuid,uuid,text) TO service_role;
