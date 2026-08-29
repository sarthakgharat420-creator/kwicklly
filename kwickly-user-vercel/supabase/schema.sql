-- KWICKLY Supabase backend setup
-- Run this entire file once in Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Kwickly User',
  phone text not null default '',
  city text not null default 'Badlapur',
  address text not null default '',
  pincode text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id bigint primary key,
  name text not null,
  local_name text not null default '',
  brand text not null,
  unit text not null,
  category text not null,
  price numeric(10,2) not null check (price >= 0),
  mrp numeric(10,2) not null check (mrp >= price),
  rating numeric(2,1) not null default 0 check (rating between 0 and 5),
  reviews integer not null default 0 check (reviews >= 0),
  eta integer not null default 10 check (eta > 0),
  stock integer not null default 100 check (stock >= 0),
  image_url text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cart_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id bigint not null references public.products(id) on delete cascade,
  quantity integer not null check (quantity between 1 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table if not exists public.wishlist_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id bigint not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null default ('KW' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  user_id uuid not null references auth.users(id) on delete cascade,
  subtotal numeric(10,2) not null check (subtotal >= 0),
  delivery_fee numeric(10,2) not null default 0 check (delivery_fee >= 0),
  handling_fee numeric(10,2) not null default 0 check (handling_fee >= 0),
  total numeric(10,2) not null check (total >= 0),
  payment_method text not null check (payment_method in ('Cash on Delivery', 'UPI', 'Credit / Debit Card', 'Net Banking')),
  status text not null default 'Order confirmed' check (status in ('Order confirmed', 'Items packed', 'Out for delivery', 'Delivered', 'Cancelled')),
  delivery_name text not null,
  delivery_phone text not null,
  delivery_address text not null,
  delivery_city text not null,
  delivery_pincode text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id bigint not null references public.products(id),
  product_name text not null,
  quantity integer not null check (quantity between 1 and 10),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  email text not null,
  subject text not null,
  message text not null,
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved')),
  created_at timestamptz not null default now()
);

create index if not exists cart_items_user_id_idx on public.cart_items(user_id);
create index if not exists wishlist_items_user_id_idx on public.wishlist_items(user_id);
create index if not exists orders_user_id_created_at_idx on public.orders(user_id, created_at desc);
create index if not exists order_items_order_id_idx on public.order_items(order_id);
create index if not exists contact_messages_user_id_idx on public.contact_messages(user_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists cart_items_set_updated_at on public.cart_items;
create trigger cart_items_set_updated_at before update on public.cart_items
for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at before update on public.orders
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', 'Kwickly User'))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.contact_messages enable row level security;

drop policy if exists "Public can view active products" on public.products;
create policy "Public can view active products"
on public.products for select
to anon, authenticated
using (is_active = true);

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
on public.profiles for select
to authenticated
using ((select auth.uid()) = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
on public.profiles for insert
to authenticated
with check ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
on public.profiles for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

drop policy if exists "Users can view own cart" on public.cart_items;
create policy "Users can view own cart"
on public.cart_items for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own cart" on public.cart_items;
create policy "Users can insert own cart"
on public.cart_items for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own cart" on public.cart_items;
create policy "Users can update own cart"
on public.cart_items for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own cart" on public.cart_items;
create policy "Users can delete own cart"
on public.cart_items for delete
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can view own wishlist" on public.wishlist_items;
create policy "Users can view own wishlist"
on public.wishlist_items for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own wishlist" on public.wishlist_items;
create policy "Users can insert own wishlist"
on public.wishlist_items for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own wishlist" on public.wishlist_items;
create policy "Users can delete own wishlist"
on public.wishlist_items for delete
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can view own orders" on public.orders;
create policy "Users can view own orders"
on public.orders for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can create own orders" on public.orders;
create policy "Users can create own orders"
on public.orders for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can view own order items" on public.order_items;
create policy "Users can view own order items"
on public.order_items for select
to authenticated
using (exists (
  select 1 from public.orders
  where orders.id = order_items.order_id
  and orders.user_id = (select auth.uid())
));

drop policy if exists "Users can create own order items" on public.order_items;
create policy "Users can create own order items"
on public.order_items for insert
to authenticated
with check (exists (
  select 1 from public.orders
  where orders.id = order_items.order_id
  and orders.user_id = (select auth.uid())
));

drop policy if exists "Anyone can send contact messages" on public.contact_messages;
create policy "Anyone can send contact messages"
on public.contact_messages for insert
to anon, authenticated
with check (user_id is null or user_id = (select auth.uid()));

drop policy if exists "Users can view own contact messages" on public.contact_messages;
create policy "Users can view own contact messages"
on public.contact_messages for select
to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.profiles, public.products, public.cart_items, public.wishlist_items, public.orders, public.order_items, public.contact_messages from anon, authenticated;
grant select on public.products to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.cart_items to authenticated;
grant select, insert, delete on public.wishlist_items to authenticated;
grant select, insert on public.orders to authenticated;
grant select, insert on public.order_items to authenticated;
grant insert on public.contact_messages to anon, authenticated;
grant select on public.contact_messages to authenticated;
grant usage, select on sequence public.order_items_id_seq to authenticated;
grant usage, select on sequence public.contact_messages_id_seq to anon, authenticated;

insert into public.products (id, name, local_name, brand, unit, category, price, mrp, rating, reviews, eta, stock, image_url, is_active)
values
  (1, 'Fresh Robusta Bananas', 'ताजी केळी', 'Kwickly Farm Fresh', '500 g (3–4 pcs)', 'Fruits & Vegetables', 38, 55, 4.8, 1420, 10, 100, 'https://images.unsplash.com/photo-1603833665858-e61d17a86224?auto=format&fit=crop&w=700&q=85', true),
  (2, 'Hybrid Fresh Red Tomatoes', 'ताजे लाल टोमॅटो', 'Kwickly Farm Fresh', '1 kg', 'Fruits & Vegetables', 28, 40, 4.7, 980, 11, 100, 'https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=700&q=85', true),
  (3, 'Royal Shimla Red Apples', 'शिमला सफरचंद', 'Himalayan Harvest', '4 pcs (500–600 g)', 'Fruits & Vegetables', 139, 180, 4.9, 650, 10, 100, 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=700&q=85', true),
  (4, 'Fresh Hydroponic Spinach', 'ताजी हिरवी पालक', 'Kwickly Green', '250 g bunch', 'Fruits & Vegetables', 24, 35, 4.6, 420, 12, 100, 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=700&q=85', true),
  (5, 'Nashik Red Onions', 'नाशिक लाल कांदा', 'Kwickly Farm Fresh', '1 kg', 'Fruits & Vegetables', 36, 50, 4.8, 2100, 10, 100, 'https://images.unsplash.com/photo-1508747703725-719777637510?auto=format&fit=crop&w=700&q=85', true),
  (6, 'Fresh Green Coriander', 'ताजी हिरवी कोथिंबीर', 'Kwickly Farm Fresh', '100 g', 'Fruits & Vegetables', 15, 20, 4.7, 890, 10, 100, 'https://images.unsplash.com/photo-1601493700631-2b16ec4b4716?auto=format&fit=crop&w=700&q=85', true),
  (7, 'Farm Fresh Toned Milk', 'ताजे टोन्ड दूध', 'Amul', '500 ml pouch', 'Dairy & Breakfast', 27, 28, 4.9, 3800, 9, 100, 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=700&q=85', true),
  (8, 'Salted Butter Block', 'खारट लोणी', 'Amul', '100 g', 'Dairy & Breakfast', 56, 60, 4.9, 2900, 10, 100, 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?auto=format&fit=crop&w=700&q=85', true),
  (9, '100% Whole Wheat Bread', 'संपूर्ण गव्हाचा ब्रेड', 'Britannia', '400 g pack', 'Dairy & Breakfast', 45, 50, 4.7, 1120, 10, 100, 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=700&q=85', true),
  (10, 'India''s Magic Masala Chips', 'मॅजिक मसाला चिप्स', 'Lay''s', '48 g pouch', 'Snacks & Munchies', 20, 20, 4.8, 3400, 9, 100, 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?auto=format&fit=crop&w=700&q=85', true),
  (11, 'Nagpur Aloo Bhujia', 'नागपूर आलू भुजिया', 'Haldiram''s', '200 g pack', 'Snacks & Munchies', 52, 60, 4.9, 1950, 10, 100, 'https://images.unsplash.com/photo-1626132647523-66f5bf380027?auto=format&fit=crop&w=700&q=85', true),
  (12, 'Classic Salted Potato Chips', 'क्लासिक सॉल्टेड चिप्स', 'Kwickly Select', '75 g pouch', 'Snacks & Munchies', 35, 40, 4.6, 730, 12, 100, 'https://images.unsplash.com/photo-1613919113640-25732ec5e61f?auto=format&fit=crop&w=700&q=85', true),
  (13, 'Original Taste Cola', 'ओरिजिनल कोला', 'Coca-Cola', '300 ml can', 'Cold Drinks & Juices', 40, 40, 4.8, 2600, 10, 100, 'https://images.unsplash.com/photo-1629203849820-fdd70d49c38e?auto=format&fit=crop&w=700&q=85', true),
  (14, 'Fresh Orange Juice', 'ताज्या संत्र्याचा रस', 'Kwickly Pressed', '300 ml bottle', 'Cold Drinks & Juices', 79, 99, 4.7, 540, 11, 100, 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=700&q=85', true),
  (15, '2-Minute Masala Noodles', 'मसाला नूडल्स', 'Maggi', '70 g single pack', 'Instant Food', 14, 15, 4.8, 7200, 10, 100, 'https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=700&q=85', true),
  (16, 'Crispy Punjabi Samosa', 'कुरकुरीत पंजाबी समोसा', 'Kwickly Kitchen', '2 pcs', 'Instant Food', 49, 60, 4.7, 840, 15, 100, 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=700&q=85', true),
  (17, 'Classic Instant Coffee', 'क्लासिक इन्स्टंट कॉफी', 'Nescafé', '50 g jar', 'Tea & Coffee', 189, 220, 4.8, 1490, 10, 100, 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=700&q=85', true),
  (18, 'Dishwash Liquid Gel', 'भांडी धुण्याचा जेल', 'Vim', '750 ml bottle', 'Home Care', 105, 120, 4.8, 2200, 10, 100, 'https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=700&q=85', true)
on conflict (id) do update set
  name = excluded.name,
  local_name = excluded.local_name,
  brand = excluded.brand,
  unit = excluded.unit,
  category = excluded.category,
  price = excluded.price,
  mrp = excluded.mrp,
  rating = excluded.rating,
  reviews = excluded.reviews,
  eta = excluded.eta,
  stock = excluded.stock,
  image_url = excluded.image_url,
  is_active = excluded.is_active,
  updated_at = now();

-- Create missing profiles for users that existed before this setup was run.
insert into public.profiles (id, name)
select id, coalesce(raw_user_meta_data ->> 'full_name', 'Kwickly User')
from auth.users
on conflict (id) do nothing;
