const baseUrl = process.env.SELLER_AGENT_URL || "http://127.0.0.1:8787";
const request = {
  schema: "https://alkafi.example/schemas/dealbridge/quote-request-v1.json",
  requestId: "dealbridge-local-demo-0001", serviceType: "digital_market_research",
  description: "Concise market-entry research brief.",
  budget: { amountMinor: 25000, currency: "EUR" }, deliveryDeadlineDays: 5,
  paymentExecutionAllowed: false, customerFundsCustodyAllowed: false
};
const cardResponse = await fetch(`${baseUrl}/.well-known/agent-card.json`);
if (!cardResponse.ok) throw new Error(`Agent Card lookup failed: ${cardResponse.status}`);
const card = await cardResponse.json();
const response = await fetch(`${baseUrl}/message:send`, {
  method: "POST",
  headers: { "content-type": "application/a2a+json", "a2a-version": "1.0" },
  body: JSON.stringify({ message: { messageId: crypto.randomUUID(), role: "ROLE_USER", parts: [{ text: JSON.stringify(request) }] } })
});
const payload = await response.json();
if (!response.ok) throw new Error(`Seller request failed: ${JSON.stringify(payload)}`);
const quote = JSON.parse(payload.task.artifacts[0].parts[0].text);
const checks = {
  requestMatches: quote.requestId === request.requestId,
  serviceMatches: quote.serviceType === request.serviceType,
  currencyMatches: quote.price.currency === request.budget.currency,
  withinBudget: quote.price.amountMinor > 0 && quote.price.amountMinor <= request.budget.amountMinor,
  deliveryOnTime: quote.deliveryDays > 0 && quote.deliveryDays <= request.deliveryDeadlineDays,
  nonBinding: quote.binding === false,
  noPaymentExecution: quote.paymentExecutionAllowed === false,
  noCustody: quote.customerFundsCustodyAllowed === false
};
const valid = Object.values(checks).every(Boolean);
console.log(JSON.stringify({ buyerAgent: "alkafi-demo-buyer-agent", discoveredSeller: card.name,
  sellerAgentId: quote.sellerAgentId, taskId: payload.task.id, quote, checks,
  dealBridgeStatus: valid ? "awaiting_human_approval" : "rejected",
  note: "Demo only. No contract, payment, payout or customer-funds custody." }, null, 2));
if (!valid) process.exitCode = 1;
