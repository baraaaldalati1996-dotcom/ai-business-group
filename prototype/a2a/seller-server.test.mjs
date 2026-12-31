import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const port = 18787;
const base = `http://127.0.0.1:${port}`;
let child;

async function waitForServer() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${base}/.well-known/agent-card.json`);
      if (r.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error("Seller server did not start");
}

async function sendRequest(payload) {
  return fetch(`${base}/message:send`, {
    method: "POST",
    headers: { "content-type": "application/a2a+json", "a2a-version": "1.0" },
    body: JSON.stringify({ message: { messageId: "test-message-0001", role: "ROLE_USER", parts: [{ text: JSON.stringify(payload) }] } })
  });
}

test.before(async () => {
  child = spawn(process.execPath, ["prototype/a2a/seller-server.mjs"], {
    cwd: process.cwd(), env: { ...process.env, PORT: String(port), QUIET: "1" }, stdio: "ignore"
  });
  await waitForServer();
});
test.after(() => child?.kill("SIGTERM"));

test("publishes a local Seller Agent Card", async () => {
  const response = await fetch(`${base}/.well-known/agent-card.json`);
  const card = await response.json();
  assert.equal(response.status, 200);
  assert.equal(card.name, "Alkafi Demo Seller Agent");
  assert.equal(card.protocolVersion, "1.0");
});

test("returns a non-binding quote within buyer constraints", async () => {
  const response = await sendRequest({
    requestId: "day7-test-request", serviceType: "digital_market_research",
    budget: { amountMinor: 25000, currency: "EUR" }, deliveryDeadlineDays: 5,
    paymentExecutionAllowed: false, customerFundsCustodyAllowed: false
  });
  const body = await response.json();
  const quote = JSON.parse(body.task.artifacts[0].parts[0].text);
  assert.equal(response.status, 200);
  assert.equal(quote.requestId, "day7-test-request");
  assert.ok(quote.price.amountMinor <= 25000);
  assert.ok(quote.deliveryDays <= 5);
  assert.equal(quote.binding, false);
});

test("rejects any request enabling payment or custody", async () => {
  const response = await sendRequest({
    requestId: "day7-test-payment-block", serviceType: "digital_market_research",
    budget: { amountMinor: 25000, currency: "EUR" }, deliveryDeadlineDays: 5,
    paymentExecutionAllowed: true, customerFundsCustodyAllowed: false
  });
  const body = await response.json();
  assert.equal(response.status, 400);
  assert.match(body.error, /disabled/);
});

test("rejects unsupported A2A protocol versions", async () => {
  const response = await fetch(`${base}/message:send`, {
    method: "POST", headers: { "content-type": "application/a2a+json", "a2a-version": "9.9" },
    body: JSON.stringify({ message: { role: "ROLE_USER", parts: [{ text: "{}" }] } })
  });
  assert.equal(response.status, 400);
});
