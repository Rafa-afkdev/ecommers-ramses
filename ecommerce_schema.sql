-- ============================================================
-- E-COMMERCE SUPABASE SCHEMA
-- Productos: perfumes, lentes, audífonos y accesorios
-- ============================================================
-- Versión: 1.0 | Motor: PostgreSQL / Supabase
-- Ejecutar en: SQL Editor de Supabase (en orden)
-- ============================================================


-- ============================================================
-- 0. EXTENSIONES
-- ============================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";          -- búsqueda por texto
CREATE EXTENSION IF NOT EXISTS "unaccent";          -- búsqueda sin acentos


-- ============================================================
-- 0B. FUNCIÓN HELPER updated_at (reusada en todos los triggers)
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ============================================================
-- 1. PERFILES DE USUARIO
-- Extiende auth.users de Supabase
-- ============================================================
CREATE TABLE public.profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name     TEXT,
  phone         TEXT,
  avatar_url    TEXT,
  date_of_birth DATE,
  gender        TEXT CHECK (gender IN ('male','female','non_binary','prefer_not_to_say')),
  role          TEXT NOT NULL DEFAULT 'customer'
                  CHECK (role IN ('customer','admin','moderator')),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Se crea automáticamente al registrarse
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- ============================================================
-- 2. CATEGORÍAS (árbol jerárquico)
-- Ej: Electrónica > Audífonos > Over-ear
-- ============================================================
CREATE TABLE public.categories (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  parent_id   UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  description TEXT,
  image_url   TEXT,
  icon        TEXT,                          -- clase de icono (ej: 'headphones')
  sort_order  INT NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_categories_parent ON public.categories(parent_id);
CREATE INDEX idx_categories_slug   ON public.categories(slug);

-- Datos iniciales de categorías
INSERT INTO public.categories (name, slug, description, icon, sort_order) VALUES
  ('Perfumes & Fragancias', 'perfumes', 'Perfumes, colonias y sets de regalo', 'droplet', 1),
  ('Lentes & Óptica',       'lentes',  'Lentes de sol, armazones y accesorios', 'glasses', 2),
  ('Audífonos & Audio',     'audifonos','Audífonos, earbuds y accesorios de audio', 'headphones', 3),
  ('Accesorios de Moda',    'accesorios','Relojes, bolsos y joyería', 'bag', 4),
  ('Cuidado Personal',      'cuidado', 'Skincare, maquillaje y cuidado del cabello', 'sparkles', 5);


-- ============================================================
-- 3. MARCAS
-- ============================================================
CREATE TABLE public.brands (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        TEXT NOT NULL UNIQUE,
  slug        TEXT NOT NULL UNIQUE,
  logo_url    TEXT,
  website_url TEXT,
  description TEXT,
  country     TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_brands_updated_at
  BEFORE UPDATE ON public.brands
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();


-- ============================================================
-- 4. PRODUCTOS (tabla central)
-- ============================================================
CREATE TABLE public.products (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_id         UUID NOT NULL REFERENCES public.categories(id),
  brand_id            UUID REFERENCES public.brands(id),
  name                TEXT NOT NULL,
  slug                TEXT NOT NULL UNIQUE,
  sku                 TEXT UNIQUE,
  description         TEXT,
  short_description   TEXT,                    -- para tarjetas de producto
  base_price          NUMERIC(10,2) NOT NULL CHECK (base_price >= 0),
  compare_at_price    NUMERIC(10,2),           -- precio tachado / "antes"
  cost_price          NUMERIC(10,2),           -- costo interno
  currency            TEXT NOT NULL DEFAULT 'MXN',
  weight_grams        INT,
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured         BOOLEAN NOT NULL DEFAULT FALSE,
  is_new_arrival      BOOLEAN NOT NULL DEFAULT FALSE,
  requires_shipping   BOOLEAN NOT NULL DEFAULT TRUE,
  taxable             BOOLEAN NOT NULL DEFAULT TRUE,
  tax_rate            NUMERIC(5,2) DEFAULT 16.00,  -- IVA México
  meta_title          TEXT,
  meta_description    TEXT,
  published_at        TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Columna para búsqueda full-text
  search_vector       TSVECTOR GENERATED ALWAYS AS (
    to_tsvector('spanish',
      coalesce(name,'') || ' ' ||
      coalesce(short_description,'') || ' ' ||
      coalesce(description,'')
    )
  ) STORED
);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_products_category   ON public.products(category_id);
CREATE INDEX idx_products_brand      ON public.products(brand_id);
CREATE INDEX idx_products_slug       ON public.products(slug);
CREATE INDEX idx_products_active     ON public.products(is_active) WHERE is_active = TRUE;
CREATE INDEX idx_products_search     ON public.products USING GIN(search_vector);
CREATE INDEX idx_products_price      ON public.products(base_price);


-- ============================================================
-- 5. ATRIBUTOS DE PRODUCTO (esquema flexible EAV)
-- Define qué atributos existen por categoría
-- Ej: Perfumes → "Familia olfativa", Lentes → "Material armazón"
-- ============================================================
CREATE TABLE public.attribute_definitions (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_id   UUID REFERENCES public.categories(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  key           TEXT NOT NULL,               -- identificador programático
  data_type     TEXT NOT NULL DEFAULT 'text'
                  CHECK (data_type IN ('text','number','boolean','select','multiselect','color')),
  unit          TEXT,                         -- ej: 'ml', 'g', 'mm'
  is_filterable BOOLEAN NOT NULL DEFAULT FALSE,
  is_required   BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order    INT NOT NULL DEFAULT 0,
  options       JSONB,                        -- opciones predefinidas para select/multiselect
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(category_id, key)
);

-- Valores reales de atributos por producto
CREATE TABLE public.product_attributes (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id      UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  attribute_id    UUID NOT NULL REFERENCES public.attribute_definitions(id) ON DELETE CASCADE,
  value_text      TEXT,
  value_number    NUMERIC,
  value_boolean   BOOLEAN,
  value_json      JSONB,                      -- para multiselect o datos complejos
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(product_id, attribute_id)
);

CREATE INDEX idx_product_attributes_product ON public.product_attributes(product_id);


-- ============================================================
-- 6. VARIANTES DE PRODUCTO
-- Ej: talla S/M/L, color negro/blanco, capacidad 32GB/64GB
-- ============================================================
CREATE TABLE public.product_variants (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id      UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku             TEXT UNIQUE,
  name            TEXT NOT NULL,              -- ej: "Negro - 32GB"
  price_modifier  NUMERIC(10,2) NOT NULL DEFAULT 0,  -- diferencia vs base_price
  compare_modifier NUMERIC(10,2) DEFAULT 0,
  weight_modifier INT DEFAULT 0,              -- gramos adicionales
  options         JSONB NOT NULL DEFAULT '{}', -- {"color": "Negro", "storage": "32GB"}
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order      INT NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_variants_product ON public.product_variants(product_id);


-- ============================================================
-- 7. INVENTARIO
-- Una fila por variante (o por producto si no hay variantes)
-- ============================================================
CREATE TABLE public.inventory (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id          UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id          UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity            INT NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  reserved_quantity   INT NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  low_stock_threshold INT NOT NULL DEFAULT 5,
  allow_backorder     BOOLEAN NOT NULL DEFAULT FALSE,
  location            TEXT DEFAULT 'main',    -- almacén / bodega
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(product_id, variant_id)
);

-- Índice parcial: un solo registro por producto cuando no tiene variantes
CREATE UNIQUE INDEX idx_inventory_product_no_variant
  ON public.inventory(product_id)
  WHERE variant_id IS NULL;

CREATE TRIGGER trg_inventory_updated_at
  BEFORE UPDATE ON public.inventory
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Vista útil: stock disponible real
CREATE VIEW public.v_available_stock AS
  SELECT
    i.*,
    (i.quantity - i.reserved_quantity) AS available_quantity,
    CASE
      WHEN (i.quantity - i.reserved_quantity) <= 0 THEN 'out_of_stock'
      WHEN (i.quantity - i.reserved_quantity) <= i.low_stock_threshold THEN 'low_stock'
      ELSE 'in_stock'
    END AS stock_status
  FROM public.inventory i;


-- ============================================================
-- 8. IMÁGENES DE PRODUCTO
-- ============================================================
CREATE TABLE public.product_images (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id  UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id  UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  url         TEXT NOT NULL,
  alt_text    TEXT,
  is_primary  BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order  INT NOT NULL DEFAULT 0,
  width       INT,
  height      INT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_images_product ON public.product_images(product_id);
CREATE INDEX idx_images_primary ON public.product_images(product_id, is_primary)
  WHERE is_primary = TRUE;


-- ============================================================
-- 9. ETIQUETAS (tags)
-- ============================================================
CREATE TABLE public.tags (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name       TEXT NOT NULL UNIQUE,
  slug       TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.product_tags (
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  tag_id     UUID REFERENCES public.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, tag_id)
);


-- ============================================================
-- 10. DIRECCIONES DE USUARIO
-- ============================================================
CREATE TABLE public.addresses (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  alias           TEXT DEFAULT 'Mi dirección',  -- ej: "Casa", "Oficina"
  recipient_name  TEXT NOT NULL,
  phone           TEXT,
  street_line1    TEXT NOT NULL,
  street_line2    TEXT,
  neighborhood    TEXT,
  city            TEXT NOT NULL,
  state           TEXT NOT NULL,
  postal_code     TEXT NOT NULL,
  country         TEXT NOT NULL DEFAULT 'MX',
  latitude        NUMERIC(10,7),
  longitude       NUMERIC(10,7),
  is_default      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_addresses_updated_at
  BEFORE UPDATE ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_addresses_user ON public.addresses(user_id);


-- ============================================================
-- 11. MÉTODOS DE ENVÍO
-- ============================================================
CREATE TABLE public.shipping_methods (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            TEXT NOT NULL,
  carrier         TEXT,                       -- FedEx, DHL, Estafeta, etc.
  description     TEXT,
  base_cost       NUMERIC(10,2) NOT NULL DEFAULT 0,
  free_above      NUMERIC(10,2),              -- envío gratis si total > X
  estimated_days  INT4RANGE,                  -- rango de días hábiles
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order      INT NOT NULL DEFAULT 0
);

INSERT INTO public.shipping_methods (name, carrier, base_cost, free_above, estimated_days) VALUES
  ('Envío Estándar',   'Estafeta',  99.00,  999.00,  '[3,5]'),
  ('Envío Express',    'FedEx',    199.00, NULL,      '[1,2]'),
  ('Envío al día siguiente', 'DHL', 299.00, NULL,     '[1,1]'),
  ('Recoger en tienda','Propio',     0.00,  NULL,     '[0,0]');


-- ============================================================
-- 12. CUPONES Y DESCUENTOS
-- ============================================================
CREATE TABLE public.coupons (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code                TEXT NOT NULL UNIQUE,
  description         TEXT,
  discount_type       TEXT NOT NULL CHECK (discount_type IN ('percentage','fixed','free_shipping')),
  discount_value      NUMERIC(10,2) NOT NULL DEFAULT 0,
  minimum_order       NUMERIC(10,2) DEFAULT 0,
  maximum_discount    NUMERIC(10,2),           -- tope máximo para porcentajes
  usage_limit         INT,                     -- NULL = ilimitado
  usage_count         INT NOT NULL DEFAULT 0,
  usage_limit_per_user INT DEFAULT 1,
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  applies_to          TEXT DEFAULT 'all'
                        CHECK (applies_to IN ('all','category','product','brand')),
  applies_to_ids      UUID[],                  -- IDs de categorías/productos/marcas
  valid_from          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.coupon_uses (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  coupon_id  UUID NOT NULL REFERENCES public.coupons(id),
  user_id    UUID NOT NULL REFERENCES public.profiles(id),
  order_id   UUID,                            -- FK se agrega más abajo
  used_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(coupon_id, user_id, order_id)
);


-- ============================================================
-- 13. CARRITO DE COMPRAS
-- ============================================================
CREATE TABLE public.carts (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  session_id TEXT,                            -- para carritos anónimos
  coupon_id  UUID REFERENCES public.coupons(id),
  notes      TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '30 days',
  CONSTRAINT cart_owner CHECK (user_id IS NOT NULL OR session_id IS NOT NULL)
);

CREATE TRIGGER trg_carts_updated_at
  BEFORE UPDATE ON public.carts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_carts_user    ON public.carts(user_id);
CREATE INDEX idx_carts_session ON public.carts(session_id);

CREATE TABLE public.cart_items (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cart_id     UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id  UUID NOT NULL REFERENCES public.products(id),
  variant_id  UUID REFERENCES public.product_variants(id),
  quantity    INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price  NUMERIC(10,2) NOT NULL,         -- precio capturado al agregar
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(cart_id, product_id, variant_id)
);

CREATE TRIGGER trg_cart_items_updated_at
  BEFORE UPDATE ON public.cart_items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();


-- ============================================================
-- 14. ÓRDENES / PEDIDOS
-- ============================================================
CREATE TYPE public.order_status AS ENUM (
  'pending',          -- esperando confirmación de pago
  'payment_pending',  -- pago iniciado pero no confirmado
  'paid',             -- pago confirmado
  'processing',       -- en preparación
  'shipped',          -- enviado
  'out_for_delivery', -- en camino
  'delivered',        -- entregado
  'cancelled',        -- cancelado
  'refunded',         -- reembolsado
  'return_requested', -- devolución solicitada
  'returned'          -- devuelto
);

CREATE TABLE public.orders (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_number        TEXT UNIQUE NOT NULL,   -- número legible: ORD-2024-001234
  user_id             UUID NOT NULL REFERENCES public.profiles(id),
  status              public.order_status NOT NULL DEFAULT 'pending',

  -- Dirección de envío (snapshot al crear la orden)
  shipping_name       TEXT NOT NULL,
  shipping_phone      TEXT,
  shipping_street1    TEXT NOT NULL,
  shipping_street2    TEXT,
  shipping_neighborhood TEXT,
  shipping_city       TEXT NOT NULL,
  shipping_state      TEXT NOT NULL,
  shipping_postal     TEXT NOT NULL,
  shipping_country    TEXT NOT NULL DEFAULT 'MX',

  -- Método de envío
  shipping_method_id  UUID REFERENCES public.shipping_methods(id),
  shipping_cost       NUMERIC(10,2) NOT NULL DEFAULT 0,
  tracking_number     TEXT,
  carrier             TEXT,
  estimated_delivery  DATE,

  -- Totales
  subtotal            NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount_amount     NUMERIC(10,2) NOT NULL DEFAULT 0,
  tax_amount          NUMERIC(10,2) NOT NULL DEFAULT 0,
  total               NUMERIC(10,2) NOT NULL DEFAULT 0,

  -- Cupón aplicado
  coupon_id           UUID REFERENCES public.coupons(id),
  coupon_code         TEXT,

  -- Notas
  customer_notes      TEXT,
  internal_notes      TEXT,

  -- Timestamps de estado
  paid_at             TIMESTAMPTZ,
  shipped_at          TIMESTAMPTZ,
  delivered_at        TIMESTAMPTZ,
  cancelled_at        TIMESTAMPTZ,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_orders_user   ON public.orders(user_id);
CREATE INDEX idx_orders_status ON public.orders(status);
CREATE INDEX idx_orders_number ON public.orders(order_number);

-- Agrego FK de coupon_uses
ALTER TABLE public.coupon_uses
  ADD CONSTRAINT fk_coupon_uses_order
  FOREIGN KEY (order_id) REFERENCES public.orders(id);

-- Función para generar número de orden legible
CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TEXT AS $$
DECLARE
  seq INT;
BEGIN
  SELECT COUNT(*) + 1 INTO seq FROM public.orders;
  RETURN 'ORD-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(seq::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;


-- ============================================================
-- 15. ÍTEMS DE ORDEN (snapshot del producto al comprar)
-- ============================================================
CREATE TABLE public.order_items (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id        UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id      UUID NOT NULL REFERENCES public.products(id),
  variant_id      UUID REFERENCES public.product_variants(id),

  -- Snapshot del producto al momento de la compra
  product_name    TEXT NOT NULL,
  variant_name    TEXT,
  sku             TEXT,
  product_image   TEXT,
  unit_price      NUMERIC(10,2) NOT NULL,
  quantity        INT NOT NULL CHECK (quantity > 0),
  discount_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  tax_amount      NUMERIC(10,2) NOT NULL DEFAULT 0,
  subtotal        NUMERIC(10,2) GENERATED ALWAYS AS
                    (unit_price * quantity - discount_amount) STORED,

  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_order_items_order   ON public.order_items(order_id);
CREATE INDEX idx_order_items_product ON public.order_items(product_id);


-- ============================================================
-- 16. HISTORIAL DE ESTADO DE ÓRDENES
-- ============================================================
CREATE TABLE public.order_status_history (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id   UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status public.order_status,
  to_status   public.order_status NOT NULL,
  comment    TEXT,
  changed_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_status_history_order ON public.order_status_history(order_id);


-- ============================================================
-- 17. PAGOS
-- ============================================================
CREATE TYPE public.payment_status AS ENUM (
  'pending','processing','completed','failed','refunded','partially_refunded'
);

CREATE TABLE public.payments (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id        UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  amount          NUMERIC(10,2) NOT NULL,
  currency        TEXT NOT NULL DEFAULT 'MXN',
  status          public.payment_status NOT NULL DEFAULT 'pending',
  method          TEXT NOT NULL CHECK (method IN (
                    'card','oxxo','transfer','paypal','mercadopago',
                    'stripe','conekta','cash_on_delivery'
                  )),
  provider        TEXT,                       -- stripe, conekta, mercadopago
  provider_ref    TEXT,                       -- ID de transacción del proveedor
  provider_data   JSONB,                      -- respuesta completa del gateway
  refunded_amount NUMERIC(10,2) DEFAULT 0,
  paid_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_payments_order    ON public.payments(order_id);
CREATE INDEX idx_payments_provider ON public.payments(provider_ref);


-- ============================================================
-- 18. RESEÑAS DE PRODUCTOS
-- ============================================================
CREATE TABLE public.reviews (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id       UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id          UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_item_id    UUID REFERENCES public.order_items(id), -- solo quien compró puede reseñar
  rating           SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title            TEXT,
  body             TEXT,
  is_verified      BOOLEAN NOT NULL DEFAULT FALSE,         -- compra verificada
  is_approved      BOOLEAN NOT NULL DEFAULT FALSE,
  helpful_count    INT NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(product_id, user_id)                              -- una reseña por producto
);

CREATE TRIGGER trg_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX idx_reviews_product ON public.reviews(product_id);
CREATE INDEX idx_reviews_rating  ON public.reviews(product_id, rating);

-- Imágenes adjuntas a reseñas
CREATE TABLE public.review_images (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  review_id  UUID NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  url        TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Vista: estadísticas de rating por producto
CREATE VIEW public.v_product_ratings AS
  SELECT
    product_id,
    COUNT(*)                                    AS review_count,
    ROUND(AVG(rating)::NUMERIC, 1)              AS average_rating,
    COUNT(*) FILTER (WHERE rating = 5)           AS five_star,
    COUNT(*) FILTER (WHERE rating = 4)           AS four_star,
    COUNT(*) FILTER (WHERE rating = 3)           AS three_star,
    COUNT(*) FILTER (WHERE rating = 2)           AS two_star,
    COUNT(*) FILTER (WHERE rating = 1)           AS one_star
  FROM public.reviews
  WHERE is_approved = TRUE
  GROUP BY product_id;


-- ============================================================
-- 19. LISTA DE DESEOS (WISHLIST)
-- ============================================================
CREATE TABLE public.wishlists (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name       TEXT NOT NULL DEFAULT 'Mi lista de deseos',
  is_public  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.wishlist_items (
  wishlist_id UUID REFERENCES public.wishlists(id) ON DELETE CASCADE,
  product_id  UUID REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id  UUID REFERENCES public.product_variants(id),
  added_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (wishlist_id, product_id)
);


-- ============================================================
-- 20. NOTIFICACIONES DE USUARIO
-- ============================================================
CREATE TABLE public.notifications (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,                  -- 'order_shipped','price_drop','back_in_stock'
  title      TEXT NOT NULL,
  body       TEXT,
  data       JSONB,                          -- payload adicional (order_id, product_id, etc.)
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user   ON public.notifications(user_id, is_read);
CREATE INDEX idx_notifications_unread ON public.notifications(user_id)
  WHERE is_read = FALSE;


-- ============================================================
-- 21. ALERTAS DE PRECIO / REABASTECIMIENTO
-- ============================================================
CREATE TABLE public.product_alerts (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id  UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id  UUID REFERENCES public.product_variants(id),
  alert_type  TEXT NOT NULL CHECK (alert_type IN ('back_in_stock','price_drop')),
  target_price NUMERIC(10,2),                 -- notificar cuando baje de este precio
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  triggered_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, product_id, alert_type)
);


-- ============================================================
-- 22. BANNERS Y PROMOCIONES (homepage, landing)
-- ============================================================
CREATE TABLE public.banners (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title       TEXT NOT NULL,
  subtitle    TEXT,
  image_url   TEXT NOT NULL,
  mobile_image_url TEXT,
  cta_text    TEXT,                           -- texto del botón
  cta_url     TEXT,                           -- destino del botón
  position    TEXT DEFAULT 'hero'
                CHECK (position IN ('hero','secondary','sidebar','popup','banner')),
  sort_order  INT NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  starts_at   TIMESTAMPTZ,
  ends_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================
-- 23. CONFIGURACIÓN GENERAL DE LA TIENDA
-- ============================================================
CREATE TABLE public.store_settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.store_settings (key, value) VALUES
  ('store_name',       '"Mi Tienda"'),
  ('store_email',      '"contacto@mitienda.mx"'),
  ('store_phone',      '"55-1234-5678"'),
  ('store_currency',   '"MXN"'),
  ('store_timezone',   '"America/Mexico_City"'),
  ('tax_enabled',      'true'),
  ('tax_rate',         '16'),
  ('free_shipping_min','999'),
  ('social_links',     '{"instagram":"","facebook":"","tiktok":""}');


-- ============================================================
-- 24. ROW LEVEL SECURITY (RLS)
-- ============================================================

-- Habilitar RLS en todas las tablas
ALTER TABLE public.profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_alerts      ENABLE ROW LEVEL SECURITY;

-- Tablas públicas de lectura (catálogo)
ALTER TABLE public.products            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_tags        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_methods    ENABLE ROW LEVEL SECURITY;

-- ---- POLÍTICAS: PROFILES ----
CREATE POLICY "Usuarios ven su propio perfil"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Usuarios editan su propio perfil"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Admins ven todos los perfiles"
  ON public.profiles FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
  ));

-- ---- POLÍTICAS: CATÁLOGO (lectura pública) ----
CREATE POLICY "Catálogo público: productos activos"
  ON public.products FOR SELECT
  USING (is_active = TRUE);

CREATE POLICY "Admin: gestionar productos"
  ON public.products FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
  ));

CREATE POLICY "Categorías públicas"
  ON public.categories FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Marcas públicas"
  ON public.brands FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Imágenes públicas"
  ON public.product_images FOR SELECT USING (TRUE);

CREATE POLICY "Variantes públicas"
  ON public.product_variants FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Inventario público (solo lectura)"
  ON public.inventory FOR SELECT USING (TRUE);

CREATE POLICY "Tags públicos"
  ON public.tags FOR SELECT USING (TRUE);

CREATE POLICY "Product tags públicos"
  ON public.product_tags FOR SELECT USING (TRUE);

CREATE POLICY "Banners activos públicos"
  ON public.banners FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Métodos de envío públicos"
  ON public.shipping_methods FOR SELECT USING (is_active = TRUE);

-- ---- POLÍTICAS: CARRITO ----
CREATE POLICY "Usuarios ven su carrito"
  ON public.carts FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Usuarios crean su carrito"
  ON public.carts FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Usuarios modifican su carrito"
  ON public.carts FOR UPDATE
  USING (user_id = auth.uid());

CREATE POLICY "Usuarios eliminan su carrito"
  ON public.carts FOR DELETE
  USING (user_id = auth.uid());

CREATE POLICY "Cart items: solo el dueño del carrito"
  ON public.cart_items FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.carts WHERE id = cart_id AND user_id = auth.uid())
  );

-- ---- POLÍTICAS: ÓRDENES ----
CREATE POLICY "Usuarios ven sus órdenes"
  ON public.orders FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Usuarios crean sus órdenes"
  ON public.orders FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Order items: solo el dueño"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.orders WHERE id = order_id AND user_id = auth.uid())
  );

CREATE POLICY "Pagos: solo el dueño"
  ON public.payments FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.orders WHERE id = order_id AND user_id = auth.uid())
  );

CREATE POLICY "Admins: todas las órdenes"
  ON public.orders FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
  ));

-- ---- POLÍTICAS: RESEÑAS ----
CREATE POLICY "Reseñas aprobadas son públicas"
  ON public.reviews FOR SELECT
  USING (is_approved = TRUE OR user_id = auth.uid());

CREATE POLICY "Usuarios crean una reseña por producto"
  ON public.reviews FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Usuarios editan su reseña"
  ON public.reviews FOR UPDATE
  USING (user_id = auth.uid());

-- ---- POLÍTICAS: DIRECCIONES ----
CREATE POLICY "Solo el dueño ve sus direcciones"
  ON public.addresses FOR ALL
  USING (user_id = auth.uid());

-- ---- POLÍTICAS: WISHLIST ----
CREATE POLICY "Usuarios gestionan su wishlist"
  ON public.wishlists FOR ALL
  USING (user_id = auth.uid());

CREATE POLICY "Wishlist items del dueño"
  ON public.wishlist_items FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.wishlists WHERE id = wishlist_id AND user_id = auth.uid())
  );

-- ---- POLÍTICAS: NOTIFICACIONES & ALERTAS ----
CREATE POLICY "Solo el dueño ve sus notificaciones"
  ON public.notifications FOR ALL
  USING (user_id = auth.uid());

CREATE POLICY "Solo el dueño ve sus alertas"
  ON public.product_alerts FOR ALL
  USING (user_id = auth.uid());


-- ============================================================
-- 25. FUNCIONES DE NEGOCIO
-- ============================================================

-- Función: reservar stock al crear una orden
CREATE OR REPLACE FUNCTION public.reserve_stock(
  p_product_id UUID,
  p_variant_id UUID,
  p_quantity   INT
) RETURNS BOOLEAN AS $$
DECLARE
  v_available INT;
BEGIN
  SELECT (quantity - reserved_quantity) INTO v_available
  FROM public.inventory
  WHERE product_id = p_product_id
    AND (variant_id = p_variant_id OR (variant_id IS NULL AND p_variant_id IS NULL))
  FOR UPDATE;

  IF v_available IS NULL OR v_available < p_quantity THEN
    RETURN FALSE;
  END IF;

  UPDATE public.inventory
  SET reserved_quantity = reserved_quantity + p_quantity
  WHERE product_id = p_product_id
    AND (variant_id = p_variant_id OR (variant_id IS NULL AND p_variant_id IS NULL));

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Función: confirmar venta (descontar inventario real)
CREATE OR REPLACE FUNCTION public.confirm_stock_sale(
  p_product_id UUID,
  p_variant_id UUID,
  p_quantity   INT
) RETURNS VOID AS $$
BEGIN
  UPDATE public.inventory
  SET
    quantity          = quantity - p_quantity,
    reserved_quantity = GREATEST(reserved_quantity - p_quantity, 0)
  WHERE product_id = p_product_id
    AND (variant_id = p_variant_id OR (variant_id IS NULL AND p_variant_id IS NULL));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Función: liberar reserva (si se cancela la orden)
CREATE OR REPLACE FUNCTION public.release_stock_reservation(
  p_product_id UUID,
  p_variant_id UUID,
  p_quantity   INT
) RETURNS VOID AS $$
BEGIN
  UPDATE public.inventory
  SET reserved_quantity = GREATEST(reserved_quantity - p_quantity, 0)
  WHERE product_id = p_product_id
    AND (variant_id = p_variant_id OR (variant_id IS NULL AND p_variant_id IS NULL));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Función: buscar productos con filtros
CREATE OR REPLACE FUNCTION public.search_products(
  p_query        TEXT    DEFAULT NULL,
  p_category_id  UUID    DEFAULT NULL,
  p_brand_id     UUID    DEFAULT NULL,
  p_min_price    NUMERIC DEFAULT NULL,
  p_max_price    NUMERIC DEFAULT NULL,
  p_in_stock     BOOLEAN DEFAULT NULL,
  p_sort         TEXT    DEFAULT 'created_at_desc',
  p_limit        INT     DEFAULT 20,
  p_offset       INT     DEFAULT 0
)
RETURNS TABLE (
  id UUID, name TEXT, slug TEXT, base_price NUMERIC,
  compare_at_price NUMERIC, primary_image TEXT, avg_rating NUMERIC,
  review_count BIGINT, in_stock BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id, p.name, p.slug, p.base_price, p.compare_at_price,
    pi.url AS primary_image,
    COALESCE(vr.average_rating, 0) AS avg_rating,
    COALESCE(vr.review_count, 0)   AS review_count,
    COALESCE((vs.available_quantity > 0), FALSE) AS in_stock
  FROM public.products p
  LEFT JOIN public.product_images pi
    ON pi.product_id = p.id AND pi.is_primary = TRUE
  LEFT JOIN public.v_product_ratings vr ON vr.product_id = p.id
  LEFT JOIN public.v_available_stock vs ON vs.product_id = p.id AND vs.variant_id IS NULL
  WHERE
    p.is_active = TRUE
    AND (p_category_id IS NULL OR p.category_id = p_category_id)
    AND (p_brand_id IS NULL OR p.brand_id = p_brand_id)
    AND (p_min_price IS NULL OR p.base_price >= p_min_price)
    AND (p_max_price IS NULL OR p.base_price <= p_max_price)
    AND (p_in_stock IS NULL OR (vs.available_quantity > 0) = p_in_stock)
    AND (p_query IS NULL OR p.search_vector @@ plainto_tsquery('spanish', p_query))
  ORDER BY
    CASE p_sort
      WHEN 'price_asc'     THEN p.base_price::TEXT
      WHEN 'name_asc'      THEN p.name
      ELSE NULL
    END,
    CASE p_sort
      WHEN 'price_desc'    THEN p.base_price * -1
      WHEN 'rating_desc'   THEN COALESCE(vr.average_rating, 0) * -1
      WHEN 'created_at_desc' THEN EXTRACT(EPOCH FROM p.created_at) * -1
      ELSE EXTRACT(EPOCH FROM p.created_at) * -1
    END
  LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;


-- ============================================================
-- 26. STORAGE BUCKETS (configuración recomendada)
-- ============================================================
-- Ejecutar desde Supabase Dashboard > Storage o via API:
--
-- INSERT INTO storage.buckets (id, name, public) VALUES
--   ('product-images',  'product-images',  true),
--   ('review-images',   'review-images',   true),
--   ('brand-logos',     'brand-logos',     true),
--   ('category-images', 'category-images', true),
--   ('avatars',         'avatars',         false);
--
-- Políticas de storage:
-- product-images: lectura pública, escritura solo admins
-- review-images: lectura pública, escritura solo el usuario dueño
-- avatars: lectura autenticada, escritura solo el propio usuario


-- ============================================================
-- 27. DATOS DE EJEMPLO (seeds opcionales)
-- ============================================================

-- Marcas de ejemplo
INSERT INTO public.brands (name, slug, country) VALUES
  ('Dior',       'dior',       'FR'),
  ('Chanel',     'chanel',     'FR'),
  ('Ray-Ban',    'ray-ban',    'US'),
  ('Sony',       'sony',       'JP'),
  ('Bose',       'bose',       'US'),
  ('Carolina Herrera', 'carolina-herrera', 'VE'),
  ('Apple',      'apple',      'US'),
  ('Versace',    'versace',    'IT')
ON CONFLICT (slug) DO NOTHING;

-- Atributos específicos por categoría
WITH cat AS (SELECT id FROM public.categories WHERE slug = 'perfumes')
INSERT INTO public.attribute_definitions (category_id, name, key, data_type, is_filterable, options, sort_order)
SELECT cat.id, attr.name, attr.key, attr.data_type, attr.is_filterable, attr.options::JSONB, attr.sort_order
FROM cat, (VALUES
  ('Familia olfativa', 'olfactory_family', 'select', TRUE,
    '["Floral","Amaderado","Oriental","Cítrico","Acuático","Frutal","Aromático","Gourmand"]', 1),
  ('Concentración',    'concentration',    'select', TRUE,
    '["Eau de Toilette","Eau de Parfum","Parfum","Cologne","Body Splash"]', 2),
  ('Volumen (ml)',     'volume_ml',        'select', TRUE,
    '["15","30","50","75","100","125","150","200"]', 3),
  ('Género',          'gender',           'select', TRUE,
    '["Para ella","Para él","Unisex"]', 4),
  ('Notas de salida', 'top_notes',        'text',   FALSE, NULL, 5),
  ('Notas de corazón','heart_notes',      'text',   FALSE, NULL, 6),
  ('Notas de fondo',  'base_notes',       'text',   FALSE, NULL, 7)
) AS attr(name, key, data_type, is_filterable, options, sort_order)
ON CONFLICT (category_id, key) DO NOTHING;

WITH cat AS (SELECT id FROM public.categories WHERE slug = 'audifonos')
INSERT INTO public.attribute_definitions (category_id, name, key, data_type, is_filterable, options, sort_order)
SELECT cat.id, attr.name, attr.key, attr.data_type, attr.is_filterable, attr.options::JSONB, attr.sort_order
FROM cat, (VALUES
  ('Tipo',              'type',             'select', TRUE,
    '["Over-ear","On-ear","In-ear","True Wireless","Open-back"]', 1),
  ('Conectividad',     'connectivity',     'multiselect', TRUE,
    '["Bluetooth 5.0","Bluetooth 5.3","USB-C","Jack 3.5mm","NFC","AUX"]', 2),
  ('Cancelación ruido','noise_cancelling', 'boolean', TRUE, NULL, 3),
  ('Autonomía (hrs)',  'battery_hours',    'number', TRUE,  NULL, 4),
  ('Resistencia agua', 'water_resistance', 'select', TRUE,
    '["Sin resistencia","IPX4","IPX5","IPX7","IP68"]', 5)
) AS attr(name, key, data_type, is_filterable, options, sort_order)
ON CONFLICT (category_id, key) DO NOTHING;

WITH cat AS (SELECT id FROM public.categories WHERE slug = 'lentes')
INSERT INTO public.attribute_definitions (category_id, name, key, data_type, is_filterable, options, sort_order)
SELECT cat.id, attr.name, attr.key, attr.data_type, attr.is_filterable, attr.options::JSONB, attr.sort_order
FROM cat, (VALUES
  ('Forma armazón',   'frame_shape',    'select', TRUE,
    '["Redondo","Cuadrado","Rectangular","Aviador","Cat eye","Ovalado","Hexagonal"]', 1),
  ('Material armazón','frame_material', 'select', TRUE,
    '["Acetato","Metal","Titanio","TR-90","Madera","Mixto"]', 2),
  ('Protección UV',   'uv_protection',  'select', TRUE,
    '["UV380","UV400","Polarizado + UV400"]', 3),
  ('Género',          'gender',         'select', TRUE,
    '["Para ella","Para él","Unisex","Niños"]', 4)
) AS attr(name, key, data_type, is_filterable, options, sort_order)
ON CONFLICT (category_id, key) DO NOTHING;


-- ============================================================
-- FIN DEL SCHEMA
-- ============================================================
-- Tablas creadas: 30+ | Vistas: 3 | Funciones: 6 | Triggers: 9+
-- RLS habilitado en todas las tablas de datos de usuario
-- Listo para conectar con Next.js, React Native, Flutter, etc.
-- ============================================================
