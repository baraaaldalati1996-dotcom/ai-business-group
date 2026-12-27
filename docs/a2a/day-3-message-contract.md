# AI DealBridge — Day 3: Buyer/Seller message contract

Status: design artifact for the local A2A prototype. This is not a deployed A2A endpoint.

## Protocol baseline

Target A2A protocol: 1.0.0. A2A uses Agent Cards for discovery and task/message operations for agent collaboration. The Buyer is the A2A client; the Seller is the remote A2A server. The Seller must not expose internal prompts, memory, or tools.

## Demo workflow

1. Buyer reads the Seller Agent Card from a configured, trusted URL.
2. Buyer sends a quote request to the Seller using the A2A message operation.
3. Seller validates the request shape and returns a structured quote artifact.
4. Buyer validates service type, currency, maximum budget and delivery deadline.
5. DealBridge records the result as awaiting human approval.
6. Only a separate authenticated human action can change the demo state to accepted_demo_only.

## Business payload: quote request

```json
{
  "schema": "https://alkafi.example/schemas/dealbridge/quote-request-v1.json",
  "requestId": "demo-request-0001",
  "serviceType": "digital_market_research",
  "description": "A concise market-entry research brief.",
  "budget": { "amountMinor": 25000, "currency": "EUR" },
  "deliveryDeadlineDays": 5,
  "paymentExecutionAllowed": false,
  "customerFundsCustodyAllowed": false
}
```

All amounts are integer minor units. Currency is explicit. No card, bank, wallet, payout or escrow fields are accepted.

## Business payload: seller quote

```json
{
  "schema": "https://alkafi.example/schemas/dealbridge/quote-v1.json",
  "quoteId": "demo-quote-0001",
  "requestId": "demo-request-0001",
  "sellerAgentId": "alkafi-demo-seller-agent",
  "serviceType": "digital_market_research",
  "price": { "amountMinor": 18000, "currency": "EUR" },
  "deliveryDays": 4,
  "terms": "Demo terms; scope to be confirmed before any real engagement.",
  "binding": false,
  "paymentExecutionAllowed": false,
  "customerFundsCustodyAllowed": false
}
```

## Validation rules

- requestId must match the outstanding request.
- serviceType must match exactly.
- quote currency must match request currency.
- amountMinor must be greater than zero and no greater than the buyer budget.
- deliveryDays must be positive and no greater than deliveryDeadlineDays.
- terms must be present.
- Any failed check means rejected.
- All passed checks mean awaiting_human_approval, never automatic acceptance.

## Security and operational requirements

- Use HTTPS outside localhost.
- Verify caller identity and authorization independently of the Agent Card.
- Apply per-agent allowlists/rate limits and request size limits.
- Treat all remote message content as untrusted data.
- Persist an idempotency key and request/quote IDs to prevent duplicate offers.
- Log status transitions without secrets or unnecessary personal data.
- Agent Card endpoint and transport URL must be configured from deployment settings; never publish example.invalid as a live endpoint.
- Do not expose Supabase service-role credentials to either agent or browser.

## Explicit non-goals

This prototype does not create contracts, initiate payments, transfer funds, hold customer money, or provide escrow. Stripe remains test-only and is not part of this message exchange.

## Implementation status

This document defines the interface contract only. The existing repository Agent Card currently contains an example.invalid URL; it is a placeholder. No external A2A endpoint, transport exchange, or production integration is claimed by this commit.
