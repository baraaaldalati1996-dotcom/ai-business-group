import http from "node:http";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT || 8787);
const tasks = new Map();
const agentCard = {
  name: "Alkafi Demo Seller Agent",
  description: "Returns non-binding demo quotes for digital market research.",
  version: "0.2.0",
  protocolVersion: "1.0",
  supportedInterfaces: [{ url: `http://localhost:${PORT}`, protocolBinding: "HTTP+JSON", protocolVersion: "1.0" }],
  capabilities: { streaming: false, pushNotifications: false },
  defaultInputModes: ["application/a2a+json"],
  defaultOutputModes: ["application/a2a+json"],
  skills: [{ id: "quote-digital-market-research", name: "Quote digital market research", description: "Returns a non-binding demo quote.", tags: ["quoting", "digital-services"] }]
};
function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/a2a+json; charset=utf-8" });
  res.end(JSON.stringify(body));
}
async function readBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 64000) throw new Error("Request too large");
  }
  return JSON.parse(raw || "{}");
}
function handleQuote(message) {
  const part = message.parts?.find(p => typeof p.text === "string");
  if (!part) throw new Error("A text part containing quote request JSON is required");
  const request = JSON.parse(part.text);
  const b = request.budget || {};
  if (!request.requestId || !request.serviceType || !Number.isInteger(b.amountMinor) || b.amountMinor <= 0 ||
      b.currency !== "EUR" || !Number.isInteger(request.deliveryDeadlineDays) || request.deliveryDeadlineDays <= 0) {
    throw new Error("Invalid quote request");
  }
  if (request.paymentExecutionAllowed !== false || request.customerFundsCustodyAllowed !== false) {
    throw new Error("Payment execution and customer-funds custody are disabled");
  }
  return {
    schema: "https://alkafi.example/schemas/dealbridge/quote-v1.json",
    quoteId: `quote-${randomUUID()}`, requestId: request.requestId,
    sellerAgentId: "alkafi-demo-seller-agent", serviceType: request.serviceType,
    price: { amountMinor: Math.min(18000, b.amountMinor), currency: "EUR" },
    deliveryDays: Math.min(4, request.deliveryDeadlineDays),
    terms: "Non-binding demo quote. Scope must be confirmed before any real engagement.",
    binding: false, paymentExecutionAllowed: false, customerFundsCustodyAllowed: false
  };
}
const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/.well-known/agent-card.json") return json(res, 200, agentCard);
    if (req.method !== "POST" || req.url !== "/message:send") return json(res, 404, { error: "Not found" });
    if (!["application/a2a+json", "application/json"].includes(req.headers["content-type"]?.split(";")[0])) return json(res, 415, { error: "Unsupported content type" });
    const version = req.headers["a2a-version"];
    if (version && version !== "1.0") return json(res, 400, { error: "A2A version not supported", supportedVersions: ["1.0"] });
    const body = await readBody(req);
    const message = body.message;
    if (!message || message.role !== "ROLE_USER" || !Array.isArray(message.parts)) return json(res, 400, { error: "Invalid A2A message" });
    const quote = handleQuote(message);
    const taskId = randomUUID();
    const task = { id: taskId, contextId: message.contextId || randomUUID(),
      status: { state: "TASK_STATE_COMPLETED", timestamp: new Date().toISOString() },
      artifacts: [{ artifactId: randomUUID(), name: "DealBridge demo quote", parts: [{ text: JSON.stringify(quote) }] }] };
    tasks.set(taskId, task);
    return json(res, 200, { task });
  } catch (error) { return json(res, 400, { error: error.message }); }
});
server.listen(PORT, "127.0.0.1", () => { if (process.env.QUIET !== "1") process.stdout.write(`Seller Agent listening on http://127.0.0.1:${PORT}\n`); });
