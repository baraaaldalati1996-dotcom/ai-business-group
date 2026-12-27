-- One offer per seller agent per buyer request; enforce at database level.
create unique index if not exists a2a_quotes_one_per_seller_request_idx
  on public.a2a_quotes (deal_request_id, seller_agent_id);
