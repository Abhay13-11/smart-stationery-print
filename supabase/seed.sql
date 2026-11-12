-- ============================================================================
-- DEVELOPMENT / INITIAL SEED DATA FOR SMART STATIONERY & PRINT MANAGEMENT SYSTEM
-- ============================================================================

-- 1. System Settings
INSERT INTO public.system_settings (key, value) VALUES
 ('store_name', '"Campus Smart Stationery & Print"'),
 ('currency', '"INR"'),
 ('max_file_mb', '25'),
 ('max_pages', '300'),
 ('max_copies', '25'),
 ('avg_job_seconds', '45'),
 ('file_retention_hours', '12'),
 ('printer_mode', '"MOCK"'),
 ('queue_paused', 'false'),
 ('payment_mode', '"DEV"'),
 ('razorpay_enabled', 'false'),
 ('store_phone', '"+91 9876543210"'),
 ('store_email', '"stationery@campusprint.internal"'),
 ('store_address', '"Block B, Ground Floor, Near Central Library"'),
 ('business_hours', '"Monday - Saturday: 8:30 AM - 7:30 PM"')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- 2. Print Pricing Configuration
INSERT INTO public.pricing_config (color_mode, duplex, price_per_unit, is_active) VALUES
 ('BW', 'SINGLE', 2.00, true),
 ('BW', 'DOUBLE', 3.00, true),
 ('COLOR', 'SINGLE', 10.00, true),
 ('COLOR', 'DOUBLE', 18.00, true)
ON CONFLICT (color_mode, duplex) DO UPDATE SET price_per_unit = EXCLUDED.price_per_unit;

-- 3. Default Printer
INSERT INTO public.printers (name, location, mode, status, capabilities, is_active)
SELECT 'Counter Main Laser Jet', 'Desk 1 - Main Spooler', 'MOCK', 'ONLINE', '{"color":true,"duplex":true,"sizes":["A4","A3","Letter"]}'::jsonb, true
WHERE NOT EXISTS (SELECT 1 FROM public.printers WHERE name = 'Counter Main Laser Jet');

-- 4. Stationery Categories
INSERT INTO public.stationery_categories (id, name, slug, description, icon, display_order) VALUES
 ('c1111111-1111-1111-1111-111111111111', 'Notebooks & Registers', 'notebooks-registers', 'Spiral notebooks, ruled registers, practical files and project sheets', 'BookOpen', 1),
 ('c2222222-2222-2222-2222-222222222222', 'Pens & Writing Instruments', 'pens-writing', 'Ballpoint, gel, ink pens, markers and highlighters', 'PenTool', 2),
 ('c3333333-3333-3333-3333-333333333333', 'Files & Document Folders', 'files-folders', 'Ring binders, button files, transparent project folders', 'Folder', 3),
 ('c4444444-4444-4444-4444-444444444444', 'Paper & Drawing Supplies', 'paper-drawing', 'A4 reams, graph sheets, sketchbooks and drafting tools', 'FileText', 4),
 ('c5555555-5555-5555-5555-555555555555', 'Desk Accessories & Calculators', 'accessories-calculators', 'Scientific calculators, staplers, clips and adhesive tape', 'Calculator', 5)
ON CONFLICT (slug) DO NOTHING;

-- 5. Stationery Products
INSERT INTO public.stationery_products (id, category_id, name, slug, description, sku, base_price, stock_quantity, low_stock_threshold) VALUES
 ('p1111111-1111-1111-1111-111111111111', 'c1111111-1111-1111-1111-111111111111', 'Classmate Spiral Notebook A4 (300 Pages)', 'classmate-spiral-notebook-a4-300p', 'High-quality 70 GSM paper with durable poly cover and subject dividers.', 'NOTE-SP-A4-300', 140.00, 45, 10),
 ('p2222222-2222-2222-2222-222222222222', 'c1111111-1111-1111-1111-111111111111', 'Hardbound College Practical File', 'hardbound-college-practical-file', 'Standard university approved practical register with index and blank/ruled sheets.', 'NOTE-PRAC-HB', 95.00, 60, 15),
 ('p3333333-3333-3333-3333-333333333333', 'c2222222-2222-2222-2222-222222222222', 'Pilot V7 Hi-Tecpoint Liquid Ink Pen (Blue/Black)', 'pilot-v7-liquid-ink-pen', 'Precision 0.7mm tungsten carbide tip with pure liquid ink for smooth writing.', 'PEN-PILOT-V7', 80.00, 120, 25),
 ('p4444444-4444-4444-4444-444444444444', 'c2222222-2222-2222-2222-222222222222', 'Reynolds 045 Fine Carabiner Ball Pen (Pack of 5)', 'reynolds-045-pack-5', 'Classic student favorite ultra-smooth ball pen pack.', 'PEN-REYN-PK5', 50.00, 80, 20),
 ('p5555555-5555-5555-5555-555555555555', 'c3333333-3333-3333-3333-333333333333', 'Clear A4 Display Report File (20 Pockets)', 'clear-a4-display-file-20p', 'Heavy-duty tear-resistant transparent presentation folder for lab reports.', 'FILE-A4-20P', 65.00, 50, 10),
 ('p6666666-6666-6666-6666-666666666666', 'c4444444-4444-4444-4444-444444444444', 'JK Copier A4 Paper Ream (75 GSM - 500 Sheets)', 'jk-copier-a4-ream-500', 'Crisp high-opacity paper ideal for laser printing and assignments.', 'PAPR-JK-A4-500', 320.00, 30, 8),
 ('p7777777-7777-7777-7777-777777777777', 'c5555555-5555-5555-5555-555555555555', 'Casio FX-991CW Scientific Calculator', 'casio-fx-991cw-scientific-calculator', '540+ functions, natural textbook display, battery & solar dual power for engineering students.', 'CALC-CASIO-991CW', 1450.00, 15, 3)
ON CONFLICT (slug) DO NOTHING;

-- 6. Product Variants
INSERT INTO public.product_variants (product_id, title, sku, price, stock_quantity) VALUES
 ('p3333333-3333-3333-3333-333333333333', 'Blue Ink', 'PEN-PILOT-V7-BLU', 80.00, 70),
 ('p3333333-3333-3333-3333-333333333333', 'Black Ink', 'PEN-PILOT-V7-BLK', 80.00, 50)
ON CONFLICT DO NOTHING;
