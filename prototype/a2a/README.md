# DealBridge Day 4 — local A2A transport slice

This increment implements a local Seller Agent HTTP+JSON endpoint and a separate Buyer Agent client using the A2A 1.0 message-send shape.

## Run locally
Terminal 1: `node prototype/a2a/seller-server.mjs`
Terminal 2: `node prototype/a2a/buyer-client.mjs`

Seller exposes `GET /.well-known/agent-card.json` and `POST /message:send`.
Buyer discovers the Agent Card, sends a quote request, reads the task artifact, and validates the quote.

## Boundaries
- Localhost only; no public endpoint or external deployment.
- Narrow A2A 1.0 HTTP+JSON slice, not full protocol conformance.
- No authentication; do not expose this server to the internet.
- Deterministic demo quote only; no LLM, database persistence, contracts, payments, payouts, escrow, or custody.
- Acceptance stops at `awaiting_human_approval`.

## Protocol
A2A 1.0 specifies `POST /message:send`, `application/a2a+json`, and Agent Card discovery at `/.well-known/agent-card.json`.
