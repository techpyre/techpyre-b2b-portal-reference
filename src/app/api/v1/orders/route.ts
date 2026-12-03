import { processOrder } from "@/lib/orders";
import { apiError, json } from "@/lib/http";

export async function POST(request: Request): Promise<Response> {
  const idempotencyKey = request.headers.get("idempotency-key");
  if (!idempotencyKey || !/^[A-Za-z0-9._-]{8,128}$/.test(idempotencyKey)) {
    return apiError(400, "missing_idempotency_key", "Header «Idempotency-Key» obbligatorio (8–128 caratteri [A-Za-z0-9._-]).");
  }
  const raw = await request.text();
  if (raw.length > 64_000) return apiError(413, "payload_too_large", "Payload oltre 64 KB.");
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return apiError(400, "invalid_json", "Corpo della richiesta non è JSON valido.");
  }
  const result = processOrder(payload, idempotencyKey);
  return json(result.body, result.httpStatus, { "Idempotency-Key": idempotencyKey });
}
