-- ============================================================
-- MIGRACIÓN PARA INTEGRACIÓN FIREBASE AUTH + SUPABASE DB
-- Ejecutar en: SQL Editor de tu panel de Supabase
-- ============================================================

-- 1. Eliminar la restricción de llave foránea que une profiles con auth.users de Supabase
-- Esto es necesario porque la autenticación se gestionará en Firebase y no existirá
-- un registro en auth.users de Supabase.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;

-- 2. Agregar la columna firebase_uid para enlazar los perfiles con Firebase
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS firebase_uid TEXT UNIQUE;

-- 3. Desactivar RLS en la tabla profiles
-- Al usar Firebase Auth en el frontend, las llamadas a la base de datos de Supabase
-- no tendrán una sesión de Supabase Auth, por lo que las políticas RLS que usan
-- auth.uid() bloquearán todas las operaciones. Desactivar RLS permite leer y escribir.
ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;

-- 4. Opcional: Desactivar RLS en otras tablas que realicen operaciones por usuario
-- Si RLS está activo en las siguientes tablas, también se bloquearán para usuarios
-- de Firebase. Puedes ejecutar estas líneas para permitir que los usuarios lean y escriban:
ALTER TABLE public.addresses DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_alerts DISABLE ROW LEVEL SECURITY;
