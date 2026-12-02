-- Tables, row level security and realtime for Cebuana All-Here.
-- Only tokens are stored. Raw receiver IDs, names and contact details never enter the database.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;

create type public.app_role as enum ('teller', 'investigator', 'hq', 'admin');
create type public.tier as enum ('Low', 'Watch', 'Review');
create type public.case_status as enum ('Confirmed', 'Cleared', 'Monitor');
create type public.teller_action as enum ('Cleared', 'Escalate', 'Hold');

create table public.branches (
  id text primary key,
  name text not null,
  city text not null,
  lat double precision not null,
  lng double precision not null
);

create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  role public.app_role not null,
  branch_id text references public.branches
);

create table public.transactions (
  id text primary key,
  ts timestamptz not null,
  sender_token text not null,
  receiver_token text not null,
  origin text,
  claim_branch_id text not null references public.branches,
  amount numeric(12, 2) not null check (amount > 0),
  minutes_to_claim integer not null check (minutes_to_claim >= 0)
);
create index transactions_receiver_idx on public.transactions (receiver_token);

-- Answer key for the Results screen and tests. Kept apart so investigators never see it.
create table public.ground_truth (
  transaction_id text primary key references public.transactions on delete cascade,
  label text not null
);

create table public.clusters (
  id text primary key,
  receiver_tokens text[] not null,
  base_score integer not null default 0,  -- from the rules
  boost integer not null default 0,       -- from teller escalations and holds
  score integer not null default 0,       -- set by trigger
  tier public.tier not null default 'Low',
  stats jsonb not null default '{}',
  human_flagged boolean not null default false,
  escalated boolean not null default false,
  status public.case_status,
  fraud_type text,
  peso_loss numeric(12, 2),
  flag_expires_at timestamptz,
  updated_at timestamptz not null default now()
);
create index clusters_tokens_idx on public.clusters using gin (receiver_tokens);

create table public.rule_hits (
  id bigint generated always as identity primary key,
  cluster_id text not null references public.clusters on delete cascade,
  rule text not null,
  points integer not null,
  reason text not null
);
create index rule_hits_cluster_idx on public.rule_hits (cluster_id);

create table public.counter_actions (
  id bigint generated always as identity primary key,
  cluster_id text references public.clusters on delete set null,
  branch_id text references public.branches,
  user_id uuid not null references auth.users,
  action public.teller_action not null,
  note text check (char_length(note) <= 140),
  created_at timestamptz not null default now()
);

create table public.case_reviews (
  id bigint generated always as identity primary key,
  cluster_id text not null references public.clusters on delete cascade,
  investigator_id uuid not null references auth.users,
  status public.case_status not null,
  fraud_type text check (fraud_type in (
    'Money mule collection', 'Fake remittance claim', 'Structuring',
    'Investment scam', 'Romance scam', 'Other')),
  peso_loss numeric(12, 2) check (peso_loss >= 0),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);

create table public.ai_summaries (
  id bigint generated always as identity primary key,
  cluster_id text not null references public.clusters on delete cascade,
  input_hash text not null,
  model text not null,
  observed text not null,
  why_it_matches text not null,
  next_step text not null,
  state text not null default 'draft' check (state in ('draft', 'approved')),
  created_at timestamptz not null default now(),
  unique (cluster_id, input_hash)
);

create table public.ai_calls (
  id bigint generated always as identity primary key,
  kind text not null,
  model text not null,
  latency_ms integer not null,
  input_hash text not null,
  ok boolean not null,
  fallback_used boolean not null,
  created_at timestamptz not null default now()
);

create table public.config (
  key text primary key,
  value jsonb not null
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users,
  action text not null,
  object text not null,
  created_at timestamptz not null default now()
);

-- Role helpers --------------------------------------------------------------

create function public.has_role(variadic roles public.app_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role from public.profiles where user_id = auth.uid()) = any (roles), false)
$$;

-- Row level security: every table on, then grant reads per role ---------------

alter table public.branches        enable row level security;
alter table public.profiles        enable row level security;
alter table public.transactions    enable row level security;
alter table public.ground_truth    enable row level security;
alter table public.clusters        enable row level security;
alter table public.rule_hits       enable row level security;
alter table public.counter_actions enable row level security;
alter table public.case_reviews    enable row level security;
alter table public.ai_summaries    enable row level security;
alter table public.ai_calls        enable row level security;
alter table public.config          enable row level security;
alter table public.audit_log       enable row level security;

create policy "staff read branches" on public.branches
  for select to authenticated using (true);

create policy "read own profile" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role('admin')));

-- Tellers get nothing below. They only call counter_check and counter_action.
create policy "analysts read transactions" on public.transactions
  for select to authenticated using ((select public.has_role('investigator', 'hq', 'admin')));

create policy "admin reads ground truth" on public.ground_truth
  for select to authenticated using ((select public.has_role('admin')));

create policy "analysts read clusters" on public.clusters
  for select to authenticated using ((select public.has_role('investigator', 'hq', 'admin')));

create policy "analysts read rule hits" on public.rule_hits
  for select to authenticated using ((select public.has_role('investigator', 'hq', 'admin')));

create policy "analysts read counter actions" on public.counter_actions
  for select to authenticated using ((select public.has_role('investigator', 'hq', 'admin')));

create policy "analysts read case reviews" on public.case_reviews
  for select to authenticated using ((select public.has_role('investigator', 'hq', 'admin')));

create policy "investigators read summaries" on public.ai_summaries
  for select to authenticated using ((select public.has_role('investigator', 'admin')));

create policy "investigators edit summaries" on public.ai_summaries
  for update to authenticated
  using ((select public.has_role('investigator', 'admin')))
  with check ((select public.has_role('investigator', 'admin')));

create policy "admin reads ai calls" on public.ai_calls
  for select to authenticated using ((select public.has_role('admin')));

create policy "analysts read config" on public.config
  for select to authenticated using ((select public.has_role('investigator', 'hq', 'admin')));

create policy "admin writes config" on public.config
  for all to authenticated
  using ((select public.has_role('admin')))
  with check ((select public.has_role('admin')));

create policy "hq reads audit log" on public.audit_log
  for select to authenticated using ((select public.has_role('hq', 'admin')));

-- Realtime: queue and dashboard listen here. Realtime applies the policies above.
alter publication supabase_realtime add table public.clusters, public.counter_actions;
