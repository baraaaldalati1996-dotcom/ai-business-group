import test from "node:test";
import assert from "node:assert/strict";
import { createSupabaseLedger } from "./supabase-ledger.mjs";

function mockFetch(steps) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    const step = steps.shift();
    assert.ok(step, "unexpected fetch call");
    assert.equal(init?.method || 'GET', step.method);
    return { ok: step.ok ?? true, status: step.status ?? 200, json: async () => step.body };
  };
  return { fetchImpl, calls };
}

test("claim creates one new operation", async () => {
  const mock = mockFetch([{ method: "POST", body: [{ operation_key: "request-0001" }] }]);
  const ledger = createSupabaseLedger({ url: "https://example.supabase.co", secretKey: "test-secret", fetchImpl: mock.fetchImpl });
  const result = await ledger.claim("request-0001", "a".repeat(64));
  assert.deepEqual(result, { kind: "claimed" });
  assert.equal(mock.calls.length, 1);
  assert.match(mock.calls[0].url, /a2a_idempotency_records/);
});

test("same key and same hash replays completed response", async () => {
  const mock = mockFetch([
    { method: "POST", body: [] },
    { method: "GET", body: [{ request_hash: "b".repeat(64), state: "completed", response_payload: { quoteId: "q-1" } }] }
  ]);
  const ledger = createSupabaseLedger({ url: "https://example.supabase.co", secretKey: "test-secret", fetchImpl: mock.fetchImpl });
  const result = await ledger.claim("request-0002", "b".repeat(64));
  assert.deepEqual(result, { kind: "replay", response: { quoteId: "q-1" } });
});

test("same key with different hash conflicts", async () => {
  const mock = mockFetch([
    { method: "POST", body: [] },
    { method: "GET", body: [{ request_hash: "c".repeat(64), state: "completed", response_payload: {} }] }
  ]);
  const ledger = createSupabaseLedger({ url: "https://example.supabase.co", secretKey: "test-secret", fetchImpl: mock.fetchImpl });
  const result = await ledger.claim("request-0003", "d".repeat(64));
  assert.deepEqual(result, { kind: "conflict" });
});

test("processing key reports in progress, not a second claim", async () => {
  const mock = mockFetch([
    { method: "POST", body: [] },
    { method: "GET", body: [{ request_hash: "e".repeat(64), state: "processing", response_payload: null }] }
  ]);
  const ledger = createSupabaseLedger({ url: "https://example.supabase.co", secretKey: "test-secret", fetchImpl: mock.fetchImpl });
  const result = await ledger.claim("request-0004", "e".repeat(64));
  assert.deepEqual(result, { kind: "in_progress" });
});

test("completion updates only a processing operation", async () => {
  const mock = mockFetch([{ method: "PATCH", body: [{ operation_key: "request-0005", state: "completed" }] }]);
  const ledger = createSupabaseLedger({ url: "https://example.supabase.co", secretKey: "test-secret", fetchImpl: mock.fetchImpl });
  const result = await ledger.complete("request-0005", { quoteId: "q-5" });
  assert.equal(result.state, "completed");
  assert.match(mock.calls[0].url, /state=eq.processing/);
});

test("rejects malformed keys and hashes", async () => {
  const mock = mockFetch([]);
  const ledger = createSupabaseLedger({ url: "https://example.supabase.co", secretKey: "test-secret", fetchImpl: mock.fetchImpl });
  await assert.rejects(() => ledger.claim("short", "f".repeat(64)), /Invalid Idempotency-Key/);
  await assert.rejects(() => ledger.claim("request-0006", "not-a-hash"), /Invalid SHA-256/);
  assert.equal(mock.calls.length, 0);
});
