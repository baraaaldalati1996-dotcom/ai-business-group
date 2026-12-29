-- Day 5: server-only idempotency ledger for A2A request/quote retries.
create table if not exists public.a2a_idempotency_records (
  operation_key text primary key,
  request_hash text not null,
  response_payload jsonb,
  state text not null default 'processing'
    check (state in ('processing', 'completed', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(operation_key) between 8 and 200),
  check (char_length(request_hash) between 32 and 128)
);

alter table public.a2a_idempotency_records enable row level security;

comment on table public.a2a_idempotency_records is
  'Server-only idempotency ledger for A2A request/quote operations. No anon or authenticated policies; access only through trusted server-side credentials.';
comment on column public.a2a_idempotency_records.operation_key is
  'Stable caller-supplied business operation key; unique across retries.';
comment on column public.a2a_idempotency_records.request_hash is
  'SHA-256 (hex) of canonical request payload; mismatched retries must be rejected.';
comment on column public.a2a_idempotency_records.response_payload is
  'Stored response returned for a completed retry; never stores payment credentials or funds data.';
