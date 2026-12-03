import { verifySignature } from "@/lib/stripe";
import { apiError, json } from "@/lib/http";

const MAX_PROCESSED_EVENTS = 1_000;
const processedEvents = new Set<string>();

function markProcessed(eventId: string): "processed" | "duplicate_ignored" {
  if (processedEvents.has(eventId)) return "duplicate_ignored";
  if (processedEvents.size >= MAX_PROCESSED_EVENTS) {
    const oldest = processedEvents.values().next().value;
    if (oldest !== undefined) processedEvents.delete(oldest);
  }
  processedEvents.add(eventId);
  return "processed";
}

/**
 * Endpoint webhook Stripe: verifica la firma sul body grezzo prima del parsing JSON
 * e deduplica gli eventi ripetuti sull'istanza corrente tramite `event.id`.
 */
export async function POST(request: Request): Promise<Response> {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return apiError(400, "missing_signature", "Header «Stripe-Signature» assente.");
  const raw = await request.text();
  if (raw.length > 256_000) return apiError(413, "payload_too_large", "Payload oltre 256 KB.");

  const check = await verifySignature(raw, signature);
  if (!check.valid) return apiError(400, "signature_invalid", check.reason);

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return apiError(400, "invalid_json", "Payload non è JSON valido.");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return apiError(400, "invalid_event", "Struttura evento Stripe non riconosciuta.");
  }
  const event = parsed as { id?: unknown; type?: unknown };
  if (
    typeof event.id !== "string" ||
    !event.id.startsWith("evt_") ||
    event.id.length < 6 ||
    event.id.length > 128 ||
    typeof event.type !== "string" ||
    event.type.length === 0 ||
    event.type.length > 128
  ) {
    return apiError(400, "invalid_event", "Struttura evento Stripe non riconosciuta.");
  }

  const outcome = markProcessed(event.id);
  return json({
    received: true,
    signatureVerified: true,
    eventId: event.id,
    type: event.type,
    outcome,
    signedAt: check.timestamp,
  });
}
