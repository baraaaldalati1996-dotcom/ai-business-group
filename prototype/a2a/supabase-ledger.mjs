import { createHash } from "node:crypto";

/**
 * Server-only Supabase REST adapter for public.a2a_idempotency_records.
 * Requires SUPABASE_URL and SUPABASE_SECRET_KEY in the server environment.
 * Never import this module into browser code or expose the secret key.
 */
export function createSupabaseLedger({ url, secretKey, fetchImpl = fetch }) {
  if (!url || !secretKey) throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY are required");
  const base = url.replace(/\/$/, "") + "/rest/v1/a2a_idempotency_records";
  const headers = {
    apikey: secretKey,
    "content-type": "application/json",
    accept: "application/json"
  };

  async function request(path = "", init = {}) {
    const response = await fetchImpl(base + path, {
      ...init,
      headers: { ...headers, ...(init.headers || {}) }
    });
    const body = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(`Supabase ledger request failed: ${response.status}`);
      error.status = response.status;
      error.body = body;
      throw error;
    }
    return body;
  }

  return {
    hash(payload) {
      return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
    },

    async claim(operationKey, requestHash) {
      if (typeof operationKey !== "string" || operationKey.length < 8 || operationKey.length > 200)
        throw new Error("Invalid Idempotency-Key");
      if (typeof requestHash !== "string" || !/^[a-f0-9]{64}$/.test(requestHash))
        throw new Error("Invalid SHA-256 request hash");

      const inserted = await request("?on_conflict=operation_key", {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
        body: JSON.stringify([{ operation_key: operationKey, request_hash: requestHash, state: "processing" }])
      });
      if (Array.isArray(inserted) && inserted.length === 1) return { kind: "claimed" };

      const rows = await request(`?operation_key=eq.${encodeURIComponent(operationKey)}&select=operation_key,request_hash,state,response_payload&limit=1`);
      const row = rows?.[0];
      if (!row) throw new Error("Idempotency record could not be read after insert conflict");
      if (row.request_hash !== requestHash) return { kind: "conflict" };
      if (row.state === "completed") return { kind: "replay", response: row.response_payload };
      if (row.state === "processing") return { kind: "in_progress" };
      return { kind: "failed" };
    },

    async complete(operationKey, responsePayload) {
      const rows = await request(`?operation_key=eq.${encodeURIComponent(operationKey)}&state=eq.processing`, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ state: "completed", response_payload: responsePayload, updated_at: new Date().toISOString() })
      });
      if (!Array.isArray(rows) || rows.length !== 1) throw new Error("Could not atomically complete the idempotency record");
      return rows[0];
    }
  };
}
