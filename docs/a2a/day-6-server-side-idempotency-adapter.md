# Day 6 — server-side idempotency adapter (implementation increment)

## Implemented
- Added `prototype/a2a/supabase-ledger.mjs`, a server-only REST adapter for `public.a2a_idempotency_records`.
- The adapter requires `SUPABASE_URL` and `SUPABASE_SECRET_KEY`; it does not embed credentials.
- `claim()` inserts a stable operation key with a SHA-256 request hash, then distinguishes a new claim, replay, hash conflict, in-progress request and failed request.
- `complete()` updates only a row still in `processing`, and requires one returned row.
- Added Node built-in tests using a mocked fetch implementation. They cover first claim, completed replay, mismatched hash, in-progress duplicate, completion and invalid input.

## Verification boundary
Local verification: `6` Node.js tests passed with `6` passing and `0` failing using a mocked fetch transport. These tests verify adapter behavior against mocked HTTP responses only. They do **not** prove connectivity to the live Supabase project, nor do they prove that Buyer/Seller services have been wired to this adapter. No secret key was accessed or stored. The adapter is not yet enabled in the running Seller server.

## Configuration needed for a later real integration
Set `SUPABASE_URL` and a dedicated Supabase secret key in the server's secret manager. Never use a browser-visible `NEXT_PUBLIC_*` variable for the secret. Supabase documents that secret keys bypass RLS and must remain server-side:
https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys

## Next
Wire the adapter into the Seller server, persist the quote before completing the ledger row, then run local integration tests against a dedicated test database with credentials supplied through a secure environment. Keep real payments, payouts, escrow and customer-funds custody excluded.
