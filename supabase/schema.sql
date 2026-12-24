-- ============================================================================
-- SAI SRINIVASA AUTOMOBILES — SUPABASE DATABASE SCHEMA & STRICT RLS POLICIES
-- ============================================================================
-- Single Authorized Owner Architecture (Supabase Free Plan Compatible):
--   • Exactly ONE authorized owner account: RamBabu
--   • Authentication: Supabase Auth (Email/Password) with server-side
--     username-to-email mapping (NO Phone OTP, NO SMS, NO custom password storage)
--   • NO public registration, NO public signup, NO extra owner/mechanic users
--
-- How to run:
--   1. Open your Supabase Project Dashboard -> SQL Editor
--   2. Paste and execute this entire file once
--   3. Follow the commented ADMIN SETUP STEPS at the bottom of this file
--      to register RamBabu's single Email/Password user and link owner_profiles.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. OWNER PROFILES (Enforces EXACTLY ONE active owner row)
-- ----------------------------------------------------------------------------
create table if not exists public.owner_profiles (
    id uuid primary key default gen_random_uuid(),
    auth_user_id uuid not null unique references auth.users(id) on delete cascade,
    username text not null,
    email text not null unique,
    display_name text not null default 'RamBabu',
    business_name text not null default 'Sai Srinivasa Automobiles',
    business_phone_secondary text default '9949515518',
    business_address text default 'Wyra Road, Siripuram, Near Mallavaram Stage, Nemali X Road, Madhira',
    business_hours text default '7:30 AM – 8:30 PM (Open Daily)',
    role text not null default 'owner' check (role = 'owner'),
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint chk_owner_username_format check (username ~ '^[a-z0-9._-]{3,40}$')
);

-- If upgrading from an older Phone OTP schema, add username/email columns safely
alter table if exists public.owner_profiles
    add column if not exists username text,
    add column if not exists email text;

-- Drop obsolete phone-auth uniqueness constraint if present from earlier version
alter table if exists public.owner_profiles
    drop constraint if exists owner_profiles_phone_number_key;

-- Case-insensitive unique username & email indexes
create unique index if not exists idx_owner_profiles_username_lower
    on public.owner_profiles (lower(username));

create unique index if not exists idx_owner_profiles_email_lower
    on public.owner_profiles (lower(email));

-- Enforce strictly ONE owner row in the entire database
create unique index if not exists idx_single_authorized_owner
    on public.owner_profiles ((role))
    where role = 'owner';

-- Prevent role escalation, deactivation by non-service actors, or adding extra owners
create or replace function public.enforce_single_owner_integrity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    if new.username is not null then
        new.username := lower(trim(new.username));
    end if;
    if new.email is not null then
        new.email := lower(trim(new.email));
    end if;

    if tg_op = 'INSERT' then
        if exists (select 1 from public.owner_profiles) then
            raise exception 'Only one authorized owner account (RamBabu) is permitted.';
        end if;
        new.role := 'owner';
        return new;
    end if;

    if tg_op = 'UPDATE' then
        -- Only service_role (trusted backend) may change auth_user_id, email, role, or is_active
        if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
            new.role := old.role;
            new.is_active := old.is_active;
            new.auth_user_id := old.auth_user_id;
            new.email := old.email;
        end if;
        new.updated_at := now();
        return new;
    end if;

    return new;
end;
$$;

drop trigger if exists trg_enforce_single_owner_integrity on public.owner_profiles;
create trigger trg_enforce_single_owner_integrity
    before insert or update on public.owner_profiles
    for each row execute function public.enforce_single_owner_integrity();

-- Helper function used in RLS policies
create or replace function public.is_authorized_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (
        select 1
        from public.owner_profiles op
        where op.auth_user_id = auth.uid()
          and op.role = 'owner'
          and op.is_active = true
    );
$$;

-- ----------------------------------------------------------------------------
-- 2. CATEGORIES
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    vehicle_type text not null check (vehicle_type in ('Two Wheeler', 'Four Wheeler', 'Tractor')),
    description text,
    sort_order integer not null default 0,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (name, vehicle_type)
);

-- ----------------------------------------------------------------------------
-- 3. SPARE PARTS
-- ----------------------------------------------------------------------------
create table if not exists public.spare_parts (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    telugu_name text,
    vehicle_type text not null check (vehicle_type in ('Two Wheeler', 'Four Wheeler', 'Tractor')),
    category text not null default 'General',
    category_id uuid references public.categories(id) on delete set null,
    compatible_models text,
    description text,
    price text not null default 'Contact Shop',
    price_amount numeric(12, 2) check (price_amount is null or price_amount >= 0),
    availability text not null default 'Confirm with Shop'
        check (availability in ('Available', 'Confirm with Shop', 'Low Stock', 'Out of Stock')),
    image_url text,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_spare_parts_vehicle on public.spare_parts (vehicle_type);
create index if not exists idx_spare_parts_category on public.spare_parts (category);
create index if not exists idx_spare_parts_active on public.spare_parts (is_active);

-- ----------------------------------------------------------------------------
-- 4. CUSTOMERS
-- ----------------------------------------------------------------------------
create table if not exists public.customers (
    id uuid primary key default gen_random_uuid(),
    full_name text not null,
    phone_number text not null,
    alternate_phone text,
    vehicle_details text,
    notes text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_customers_phone on public.customers (phone_number);
create index if not exists idx_customers_name on public.customers (full_name);

-- ----------------------------------------------------------------------------
-- 5. PAYMENT HISTORY (Offline / Manual Shop Records ONLY — Not Online Payments)
-- ----------------------------------------------------------------------------
create table if not exists public.payment_history (
    id uuid primary key default gen_random_uuid(),
    customer_id uuid references public.customers(id) on delete set null,
    customer_name text not null,
    customer_phone text,
    amount numeric(12, 2) not null check (amount > 0),
    payment_method text not null default 'Cash'
        check (payment_method in ('Cash', 'UPI (In-Shop)', 'Bank Transfer', 'Other Offline')),
    payment_date date not null default current_date,
    description text not null,
    reference_note text,
    status text not null default 'Recorded'
        check (status in ('Recorded', 'Corrected', 'Voided')),
    correction_of_id uuid references public.payment_history(id) on delete set null,
    correction_reason text,
    recorded_by uuid references auth.users(id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_payment_history_date on public.payment_history (payment_date desc);
create index if not exists idx_payment_history_customer on public.payment_history (customer_id);

-- ----------------------------------------------------------------------------
-- 6. CUSTOMER REQUESTS (Public Spare Part & Service Inquiries)
-- ----------------------------------------------------------------------------
create table if not exists public.customer_requests (
    id uuid primary key default gen_random_uuid(),
    customer_name text not null,
    mobile_number text not null check (mobile_number ~ '^[0-9+ -]{10,16}$'),
    part_name text not null,
    vehicle_type text not null check (vehicle_type in ('Two Wheeler', 'Four Wheeler', 'Tractor')),
    vehicle_model text,
    quantity integer not null default 1 check (quantity > 0 and quantity <= 500),
    description text,
    image_url text,
    status text not null default 'Pending'
        check (status in ('Pending', 'Contacted', 'Available', 'Not Available', 'Completed', 'Cancelled')),
    owner_notes text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_customer_requests_status on public.customer_requests (status);
create index if not exists idx_customer_requests_created on public.customer_requests (created_at desc);

-- ----------------------------------------------------------------------------
-- 7. UPDATED_AT TRIGGER HELPER
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at := now();
    return new;
end;
$$;

drop trigger if exists trg_categories_updated on public.categories;
create trigger trg_categories_updated before update on public.categories
    for each row execute function public.set_updated_at();

drop trigger if exists trg_spare_parts_updated on public.spare_parts;
create trigger trg_spare_parts_updated before update on public.spare_parts
    for each row execute function public.set_updated_at();

drop trigger if exists trg_customers_updated on public.customers;
create trigger trg_customers_updated before update on public.customers
    for each row execute function public.set_updated_at();

drop trigger if exists trg_payment_history_updated on public.payment_history;
create trigger trg_payment_history_updated before update on public.payment_history
    for each row execute function public.set_updated_at();

drop trigger if exists trg_customer_requests_updated on public.customer_requests;
create trigger trg_customer_requests_updated before update on public.customer_requests
    for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) — ENABLED ON EVERY TABLE
-- ----------------------------------------------------------------------------
alter table public.owner_profiles enable row level security;
alter table public.categories enable row level security;
alter table public.spare_parts enable row level security;
alter table public.customers enable row level security;
alter table public.payment_history enable row level security;
alter table public.customer_requests enable row level security;

-- owner_profiles: strictly owner read & limited update (no public access, no inserts/deletes)
drop policy if exists "Owner can view own profile" on public.owner_profiles;
create policy "Owner can view own profile"
    on public.owner_profiles for select
    using (public.is_authorized_owner() and auth_user_id = auth.uid());

drop policy if exists "Owner can update own profile" on public.owner_profiles;
create policy "Owner can update own profile"
    on public.owner_profiles for update
    using (public.is_authorized_owner() and auth_user_id = auth.uid())
    with check (public.is_authorized_owner() and auth_user_id = auth.uid());

-- categories: public can view active; owner has full CRUD
drop policy if exists "Public can view active categories" on public.categories;
create policy "Public can view active categories"
    on public.categories for select
    using (is_active = true);

drop policy if exists "Owner manages categories" on public.categories;
create policy "Owner manages categories"
    on public.categories for all
    using (public.is_authorized_owner())
    with check (public.is_authorized_owner());

-- spare_parts: public can view active; owner has full CRUD
drop policy if exists "Public can view active spare parts" on public.spare_parts;
create policy "Public can view active spare parts"
    on public.spare_parts for select
    using (is_active = true);

drop policy if exists "Owner manages spare parts" on public.spare_parts;
create policy "Owner manages spare parts"
    on public.spare_parts for all
    using (public.is_authorized_owner())
    with check (public.is_authorized_owner());

-- customers: strictly owner-only
drop policy if exists "Owner manages customers" on public.customers;
create policy "Owner manages customers"
    on public.customers for all
    using (public.is_authorized_owner())
    with check (public.is_authorized_owner());

-- payment_history: strictly owner-only
drop policy if exists "Owner manages payment history" on public.payment_history;
create policy "Owner manages payment history"
    on public.payment_history for all
    using (public.is_authorized_owner())
    with check (public.is_authorized_owner());

-- customer_requests: public can INSERT pending inquiries only; owner can read/update/delete
drop policy if exists "Public can submit customer inquiries" on public.customer_requests;
create policy "Public can submit customer inquiries"
    on public.customer_requests for insert
    with check (
        status = 'Pending'
        and char_length(trim(customer_name)) >= 2
        and char_length(trim(part_name)) >= 2
    );

drop policy if exists "Owner manages customer requests" on public.customer_requests;
create policy "Owner manages customer requests"
    on public.customer_requests for all
    using (public.is_authorized_owner())
    with check (public.is_authorized_owner());

-- ----------------------------------------------------------------------------
-- 9. SUPABASE STORAGE BUCKET & POLICIES (part-images)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'part-images',
    'part-images',
    true,
    5242880, -- 5 MB max
    array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = true,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Public can view part images" on storage.objects;
create policy "Public can view part images"
    on storage.objects for select
    using (bucket_id = 'part-images');

drop policy if exists "Owner can upload part images" on storage.objects;
create policy "Owner can upload part images"
    on storage.objects for insert
    with check (bucket_id = 'part-images' and public.is_authorized_owner());

drop policy if exists "Owner can update part images" on storage.objects;
create policy "Owner can update part images"
    on storage.objects for update
    using (bucket_id = 'part-images' and public.is_authorized_owner());

drop policy if exists "Owner can delete part images" on storage.objects;
create policy "Owner can delete part images"
    on storage.objects for delete
    using (bucket_id = 'part-images' and public.is_authorized_owner());

-- ----------------------------------------------------------------------------
-- 10. INITIAL ADMINISTRATIVE SETUP (RUN MANUALLY ONCE FOR RAMBABU)
-- ----------------------------------------------------------------------------
-- Step A: In Supabase Dashboard -> Authentication:
--         • Ensure Email provider is ENABLED (default on Supabase Free plan).
--         • DISABLE Phone provider (not used).
--         • DISABLE "Allow new users to sign up" (Authentication -> Sign In / Providers).
--         • Under URL Configuration, add your site URL and redirect URL:
--           https://YOUR_APP_DOMAIN/owner-login.html
--
-- Step B: In Supabase Dashboard -> Authentication -> Users -> Add User -> Create New User:
--         • Enter RamBabu's email address (used internally for Supabase Auth & password recovery).
--         • Set a strong initial password (10+ characters) and check "Auto Confirm User".
--         • Do NOT create any other user accounts.
--         • Copy the generated User UID.
--
-- Step C: Replace the placeholders below and run ONCE in SQL Editor:
--
-- insert into public.owner_profiles (auth_user_id, username, email, display_name, role, is_active)
-- values (
--     'PASTE_RAMBABU_AUTH_USER_UID_HERE',
--     'rambabu',
--     'owner@example.com',
--     'RamBabu',
--     'owner',
--     true
-- );
--
-- Step D: Set these server environment variables in your host / .env (NEVER commit secrets):
--         SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
--         SUPABASE_ANON_KEY=your_supabase_anon_key
--         SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
--         OWNER_EMAIL=owner@example.com
--         OWNER_DISPLAY_NAME=RamBabu
--         ALLOWED_ORIGIN=https://YOUR_APP_DOMAIN
-- ============================================================================
