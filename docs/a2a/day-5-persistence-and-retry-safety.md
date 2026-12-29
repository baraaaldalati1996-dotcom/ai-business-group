# Day 5 — persistence and retry safety

## Scope
This increment adds a server-only idempotency ledger for Buyer → Seller quote requests. It prevents a retried request from silently creating a second logical operation and provides a place to return the original completed response.

## Database object
- Table: `public.a2a_idempotency_records`
- Primary key: `operation_key`
- `request_hash`: SHA-256 hex of the canonical request body.
- `state`: `processing`, `completed`, or `failed`.
- `response_payload`: saved response for a completed operation.

Row Level Security is enabled. No `anon` or `authenticated` policies are created. The table is intended to be accessed only by a trusted server-side component using a server credential. Never expose a service-role key to the browser.

## Required server behavior (next implementation)
1. Require a stable `Idempotency-Key` for quote-creation requests.
2. Canonicalize the validated request and compute SHA-256.
3. Insert the operation key and hash before processing.
4. If the key exists with a different hash, return HTTP 409.
5. If the key exists as completed with the same hash, return the stored response.
6. If it is still processing, return a retryable in-progress response; do not create a second quote.
7. Save the response and set state to completed only after the quote has been persisted.
8. Keep payment execution, payout, escrow and customer-funds custody out of the system.

## Verified database observations on 2026-12-29
- Supabase project status: `ACTIVE_HEALTHY`.
- Existing tables `a2a_agents`, `a2a_deal_requests`, and `a2a_quotes` exist and have RLS enabled.
- At inspection time: 3 agent rows, 0 deal-request rows, 0 quote rows.
- RLS policies observed: active agents are publicly selectable; request creation is authenticated; open requests are visible to active sellers; quote creation is authenticated and scoped to active seller ownership; quotes are visible to their creator or buyer owner.
- Supabase security advisor reported `auth_leaked_password_protection` as a warning. Enable compromised-password protection in Supabase Auth before inviting real users.

## What this does not claim
The database ledger has been created. The Buyer and Seller Node.js services have not yet been modified to use it, and no cross-service retry test has been run. No public deployment or external A2A endpoint was created.
