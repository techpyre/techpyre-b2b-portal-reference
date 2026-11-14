import assert from "node:assert/strict";
import test from "node:test";
import { clearOrderIdempotencyCache, processOrder } from "../src/lib/orders";

const VALID_BODY = {
  role: "agent",
  companyId: "lario",
  vatRegime: "ordinaria",
  paymentMethod: "bonifico_60_dffm",
  lines: [{ sku: "VLK-CT03-24V", quantity: 10, overrideDiscountBp: 0 }],
};

test("processOrder applica idempotencyKey e rileva conflitti sullo stesso key", () => {
  clearOrderIdempotencyCache();
  const first = processOrder(VALID_BODY, "idem-key-0001");
  assert.equal(first.httpStatus, 201);
  if (first.httpStatus !== 201) return;

  const replay = processOrder(VALID_BODY, "idem-key-0001");
  assert.equal(replay.httpStatus, 201);
  if (replay.httpStatus !== 201) return;
  assert.equal(replay.body.orderCode, first.body.orderCode);

  const conflict = processOrder(
    { ...VALID_BODY, lines: [{ sku: "VLK-CT03-24V", quantity: 12, overrideDiscountBp: 0 }] },
    "idem-key-0001",
  );
  assert.equal(conflict.httpStatus, 409);
});

test("processOrder rifiuta con 422 override sopra il tetto o sotto margine minimo", () => {
  clearOrderIdempotencyCache();
  const res = processOrder(
    {
      ...VALID_BODY,
      lines: [{ sku: "VLK-CT03-24V", quantity: 10, overrideDiscountBp: 4000 }],
    },
    "idem-key-0002",
  );
  assert.equal(res.httpStatus, 422);
  assert.equal(res.body.status, "error");
  if (res.body.status === "error") {
    assert.equal(res.body.error, "override_rejected");
  }
});

test("processOrder rifiuta SKU duplicati nelle righe ordine", () => {
  clearOrderIdempotencyCache();
  const res = processOrder(
    {
      ...VALID_BODY,
      lines: [
        { sku: "VLK-CT03-24V", quantity: 5, overrideDiscountBp: 0 },
        { sku: "VLK-CT03-24V", quantity: 5, overrideDiscountBp: 100 },
      ],
    },
    "idem-key-0003",
  );
  assert.equal(res.httpStatus, 400);
  if (res.body.status === "error") {
    assert.match(res.body.message, /duplicato/i);
  }
});
