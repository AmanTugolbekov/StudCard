CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  price numeric(12,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'KGS',
  category text,
  image_url text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_partner ON products(partner_id);

ALTER TABLE discounts ADD COLUMN IF NOT EXISTS product_id uuid REFERENCES products(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_discounts_product ON discounts(product_id);

-- DEMO DATA ONLY. Not real partner offers. Clearly labelled in UI terms.
-- Fictional Bishkek demo companies; no tax IDs, no contacts, no fabricated discounts from real vendors.

INSERT INTO users (id, role, status, language, email_hash, email_encrypted, password_hash, google_sub, avatar_url)
VALUES
  ('00000000-0000-0000-0000-000000000101','partner','verified','ru',NULL,NULL,'demo-not-login',NULL,NULL),
  ('00000000-0000-0000-0000-000000000102','partner','verified','ru',NULL,NULL,'demo-not-login',NULL,NULL),
  ('00000000-0000-0000-0000-000000000103','partner','verified','ru',NULL,NULL,'demo-not-login',NULL,NULL),
  ('00000000-0000-0000-0000-000000000104','partner','verified','ru',NULL,NULL,'demo-not-login',NULL,NULL),
  ('00000000-0000-0000-0000-000000000105','partner','verified','ru',NULL,NULL,'demo-not-login',NULL,NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO partners (id, user_id, company_name, tax_id_hash, tax_id_encrypted, contact_name_encrypted, contact_phone_encrypted, contact_email_encrypted, address_encrypted, city, category, verification_status, active)
VALUES
  ('00000000-0000-0000-0000-000000001001','00000000-0000-0000-0000-000000000101','Bishkek Coffee Roasters (demo)',NULL,NULL,NULL,NULL,NULL,NULL,'Bishkek','Coffee / Cafe','verified',true),
  ('00000000-0000-0000-0000-000000001002','00000000-0000-0000-0000-000000000102','Ala-Too Bookshop (demo)',NULL,NULL,NULL,NULL,NULL,NULL,'Bishkek','Books / Stationery','verified',true),
  ('00000000-0000-0000-0000-000000001003','00000000-0000-0000-0000-000000000103','Bishkek Pharmacy Plus (demo)',NULL,NULL,NULL,NULL,NULL,NULL,'Bishkek','Pharmacy','verified',true),
  ('00000000-0000-0000-0000-000000001004','00000000-0000-0000-0000-000000000104','Kyrgyz Kitchen (demo)',NULL,NULL,NULL,NULL,NULL,NULL,'Bishkek','Restaurant','verified',true),
  ('00000000-0000-0000-0000-000000001005','00000000-0000-0000-0000-000000000105','Osh Market (demo)',NULL,NULL,NULL,NULL,NULL,NULL,'Bishkek','Groceries','verified',true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO products (id, partner_id, name, description, price, currency, category, active)
VALUES
  -- Bishkek Coffee Roasters (demo)
  ('00000000-0000-0000-0000-000000002001','00000000-0000-0000-0000-000000001001','Espresso', 'Single-origin espresso.', 120, 'KGS','Coffee',true),
  ('00000000-0000-0000-0000-000000002002','00000000-0000-0000-0000-000000001001','Cappuccino', 'Milk coffee.', 160, 'KGS','Coffee',true),
  ('00000000-0000-0000-0000-000000002003','00000000-0000-0000-0000-000000001001','Cold Brew', 'Cold brew 250ml.', 220, 'KGS','Coffee',true),
  -- Ala-Too Bookshop (demo)
  ('00000000-0000-0000-0000-000000002101','00000000-0000-0000-0000-000000001002','Notebook A5', 'Ruled notebook.', 180, 'KGS','Stationery',true),
  ('00000000-0000-0000-0000-000000002102','00000000-0000-0000-0000-000000001002','Ballpoint Pen', 'Pack of 5.', 90, 'KGS','Stationery',true),
  ('00000000-0000-0000-0000-000000002103','00000000-0000-0000-0000-000000001002','Novel', 'Fiction paperback.', 350, 'KGS','Books',true),
  -- Bishkek Pharmacy Plus (demo)
  ('00000000-0000-0000-0000-000000002201','00000000-0000-0000-0000-000000001003','Vitamin C', 'Tablets 20 pcs.', 250, 'KGS','Vitamins',true),
  ('00000000-0000-0000-0000-000000002202','00000000-0000-0000-0000-000000001003','Pain Relief', 'Tablets 10 pcs.', 150, 'KGS','OTC',true),
  -- Kyrgyz Kitchen (demo)
  ('00000000-0000-0000-0000-000000002301','00000000-0000-0000-0000-000000001004','Beshbarmak', 'Traditional meat dish.', 450, 'KGS','Kyrgyz food',true),
  ('00000000-0000-0000-0000-000000002302','00000000-0000-0000-0000-000000001004','Kuyrdak', 'Fried meat dish.', 420, 'KGS','Kyrgyz food',true),
  ('00000000-0000-0000-0000-000000002303','00000000-0000-0000-0000-000000001004','Lagman', 'Noodles with meat.', 380, 'KGS','Kyrgyz food',true),
  -- Osh Market (demo)
  ('00000000-0000-0000-0000-000000002401','00000000-0000-0000-0000-000000001005','Apples 1kg', 'Fresh apples.', 110, 'KGS','Groceries',true),
  ('00000000-0000-0000-0000-000000002402','00000000-0000-0000-0000-000000001005','Bread', 'Fresh bread.', 60, 'KGS','Groceries',true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO discounts (id, partner_id, product_id, title, description, percent, starts_at, ends_at, terms, active)
VALUES
  -- Bishkek Coffee Roasters (demo)
  ('00000000-0000-0000-0000-000000003001','00000000-0000-0000-0000-000000001001','00000000-0000-0000-0000-000000002001','10% off Espresso','DEMO ONLY. Not a real vendor offer.',10,NULL,NULL,'Demo only. Confirm with partner.',true),
  ('00000000-0000-0000-0000-000000003002','00000000-0000-0000-0000-000000001001','00000000-0000-0000-0000-000000002002','15% off Cappuccino','DEMO ONLY. Not a real vendor offer.',15,NULL,NULL,'Demo only. Confirm with partner.',true),
  ('00000000-0000-0000-0000-000000003003','00000000-0000-0000-0000-000000001001',NULL,'5% off all coffee','DEMO ONLY. Not a real vendor offer.',5,NULL,NULL,'Demo only. Confirm with partner.',true),
  -- Ala-Too Bookshop (demo)
  ('00000000-0000-0000-0000-000000003101','00000000-0000-0000-0000-000000001002','00000000-0000-0000-0000-000000002101','10% off Notebook A5','DEMO ONLY. Not a real vendor offer.',10,NULL,NULL,'Demo only. Confirm with partner.',true),
  ('00000000-0000-0000-0000-000000003102','00000000-0000-0000-0000-000000001002','00000000-0000-0000-0000-000000002102','20% off pens','DEMO ONLY. Not a real vendor offer.',20,NULL,NULL,'Demo only. Confirm with partner.',true),
  ('00000000-0000-0000-0000-000000003103','00000000-0000-0000-0000-000000001002','00000000-0000-0000-0000-000000002103','10% off novels','DEMO ONLY. Not a real vendor offer.',10,NULL,NULL,'Demo only. Confirm with partner.',true),
  -- Bishkek Pharmacy Plus (demo)
  ('00000000-0000-0000-0000-000000003201','00000000-0000-0000-0000-000000001003','00000000-0000-0000-0000-000000002201','10% off vitamin C','DEMO ONLY. Not a real vendor offer.',10,NULL,NULL,'Demo only. Confirm with partner.',true),
  -- Kyrgyz Kitchen (demo)
  ('00000000-0000-0000-0000-000000003301','00000000-0000-0000-0000-000000001004','00000000-0000-0000-0000-000000002301','10% off Beshbarmak','DEMO ONLY. Not a real vendor offer.',10,NULL,NULL,'Demo only. Confirm with partner.',true),
  ('00000000-0000-0000-0000-000000003302','00000000-0000-0000-0000-000000001004','00000000-0000-0000-0000-000000002302','10% off Kuyrdak','DEMO ONLY. Not a real vendor offer.',10,NULL,NULL,'Demo only. Confirm with partner.',true),
  ('00000000-0000-0000-0000-000000003303','00000000-0000-0000-0000-000000001004',NULL,'5% off Kyrgyz kitchen','DEMO ONLY. Not a real vendor offer.',5,NULL,NULL,'Demo only. Confirm with partner.',true),
  -- Osh Market (demo)
  ('00000000-0000-0000-0000-000000003401','00000000-0000-0000-0000-000000001005','00000000-0000-0000-0000-000000002401','10% off apples','DEMO ONLY. Not a real vendor offer.',10,NULL,NULL,'Demo only. Confirm with partner.',true)
ON CONFLICT (id) DO NOTHING;
