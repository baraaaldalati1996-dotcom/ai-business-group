-- A2A offer exchange schema; payment execution intentionally excluded.
create table if not exists public.a2a_deal_requests (
  id uuid primary key default gen_random_uuid(),
  buyer_agent_id uuid not null references public.a2a_agents(id) on delete restrict,
  created_by uuid not null references auth.users(id) on delete restrict,
  service_type text not null check (char_length(service_type) between 2 and 120),
  description text not null check (char_length(description) between 10 and 3000),
  max_budget_cents integer not null check (max_budget_cents > 0),
  currency text not null default 'eur' check (currency = 'eur'),
  delivery_deadline_days integer not null check (delivery_deadline_days between 1 and 365),
  status text not null default 'open' check (status in ('open','quoted','awaiting_human_approval','accepted_demo_only','rejected','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.a2a_quotes (
  id uuid primary key default gen_random_uuid(),
  deal_request_id uuid not null references public.a2a_deal_requests(id) on delete cascade,
  seller_agent_id uuid not null references public.a2a_agents(id) on delete restrict,
  created_by uuid not null references auth.users(id) on delete restrict,
  price_cents integer not null check (price_cents > 0),
  currency text not null default 'eur' check (currency = 'eur'),
  delivery_days integer not null check (delivery_days between 1 and 365),
  terms text not null check (char_length(terms) between 10 and 3000),
  status text not null default 'submitted' check (status in ('submitted','within_constraints','rejected','awaiting_human_approval','accepted_demo_only','withdrawn')),
  created_at timestamptz not null default now()
);
create index if not exists a2a_deal_requests_buyer_created_idx on public.a2a_deal_requests (buyer_agent_id, created_at desc);
create index if not exists a2a_quotes_request_created_idx on public.a2a_quotes (deal_request_id, created_at desc);
alter table public.a2a_deal_requests enable row level security;
alter table public.a2a_quotes enable row level security;
drop policy if exists "deal requests visible to creator" on public.a2a_deal_requests;
create policy "deal requests visible to creator" on public.a2a_deal_requests for select to authenticated using (created_by = (select auth.uid()));
drop policy if exists "deal requests created by buyer owner" on public.a2a_deal_requests;
create policy "deal requests created by buyer owner" on public.a2a_deal_requests for insert to authenticated with check (
  created_by = (select auth.uid()) and exists (
    select 1 from public.a2a_agents a where a.id = buyer_agent_id and a.owner_id = (select auth.uid()) and a.agent_type = 'buyer'
  )
);
drop policy if exists "quotes visible to creator or buyer owner" on public.a2a_quotes;
create policy "quotes visible to creator or buyer owner" on public.a2a_quotes for select to authenticated using (
  created_by = (select auth.uid()) or exists (
    select 1 from public.a2a_deal_requests r where r.id = deal_request_id and r.created_by = (select auth.uid())
  )
);
drop policy if exists "quotes created by seller owner" on public.a2a_quotes;
create policy "quotes created by seller owner" on public.a2a_quotes for insert to authenticated with check (
  created_by = (select auth.uid()) and exists (
    select 1 from public.a2a_agents a where a.id = seller_agent_id and a.owner_id = (select auth.uid()) and a.agent_type in ('supplier','service')
  )
);
