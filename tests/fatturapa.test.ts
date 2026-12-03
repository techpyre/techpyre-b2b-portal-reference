import assert from "node:assert/strict";
import test from "node:test";
import { INITIAL_STOCK } from "@/data/catalog";
import { COMPANIES } from "@/data/companies";
import { computeCheckout } from "@/lib/checkout";
import { buildFatturaPaXml, buildInvoice, unitPriceToDecimal } from "@/lib/fatturapa";

test("unitPriceToDecimal formatta Amount8DecimalType preservando 2-8 cifre decimali", () => {
  assert.equal(unitPriceToDecimal(520.2), "5.202");
  assert.equal(unitPriceToDecimal(680 * (1 - 0.1) * (1 - 0.15)), "5.202");
  assert.equal(unitPriceToDecimal(680), "6.80");
  assert.equal(unitPriceToDecimal(500), "5.00");
  assert.equal(unitPriceToDecimal(0), "0.00");
  assert.equal(unitPriceToDecimal(-0), "0.00");
  assert.throws(() => unitPriceToDecimal(Number.NaN), RangeError);
  assert.throws(() => unitPriceToDecimal(Number.POSITIVE_INFINITY), RangeError);
});

test("buildFatturaPaXml preserva PrezzoUnitario sub-cent e supera il controllo SDI 00423", () => {
  const company = COMPANIES.lario;
  const totals = computeCheckout({
    cart: { "VLK-CT03-24V": 4, "VLK-RAC-2353-12L": 60 },
    company,
    stock: INITIAL_STOCK,
    overrides: {},
    vatRegime: "ordinaria",
  });

  const invoice = buildInvoice({
    sequence: 1041,
    orderCode: "VLK-ORD-2026-000001",
    issuedAt: new Date("2026-06-15T10:00:00Z"),
    customer: company,
    totals,
    vatRegime: "ordinaria",
    paymentMethod: "bonifico_60_dffm",
  });

  const xml = buildFatturaPaXml(invoice);
  assert.match(xml, /<CodiceValore>VLK-RAC-2353-12L<\/CodiceValore>[\s\S]*?<Quantita>60\.00<\/Quantita>[\s\S]*?<PrezzoUnitario>5\.202<\/PrezzoUnitario>[\s\S]*?<PrezzoTotale>312\.12<\/PrezzoTotale>/);

  const blocks = xml.match(/<DettaglioLinee>[\s\S]*?<\/DettaglioLinee>/g) ?? [];
  assert.equal(blocks.length, 2);

  for (const block of blocks) {
    const qtyMatch = /<Quantita>([^<]+)<\/Quantita>/.exec(block);
    const unitMatch = /<PrezzoUnitario>([^<]+)<\/PrezzoUnitario>/.exec(block);
    const totalMatch = /<PrezzoTotale>([^<]+)<\/PrezzoTotale>/.exec(block);
    assert.ok(qtyMatch && unitMatch && totalMatch);
    assert.match(unitMatch[1], /^\d+\.\d{2,8}$/);
    const diff = Math.abs(Number(qtyMatch[1]) * Number(unitMatch[1]) - Number(totalMatch[1]));
    assert.ok(diff <= 0.01, `Scarto SDI 00423 troppo alto (${diff}): ${block}`);
  }
});

test("buildFatturaPaXml gestisce righe legacy prive di exactUnitCents con minimo 2 decimali", () => {
  const company = COMPANIES.lario;
  const totals = computeCheckout({
    cart: { "VLK-RAC-2353-12L": 1 },
    company,
    stock: INITIAL_STOCK,
    overrides: {},
    vatRegime: "ordinaria",
  });

  const invoice = buildInvoice({
    sequence: 1042,
    orderCode: "VLK-ORD-2026-000002",
    issuedAt: new Date("2026-06-15T10:00:00Z"),
    customer: company,
    totals,
    vatRegime: "ordinaria",
    paymentMethod: "bonifico_60_dffm",
  });

  const legacyInvoice = {
    ...invoice,
    lines: invoice.lines.map(({ exactUnitCents: _omitted, ...rest }) => {
      void _omitted;
      return rest;
    }),
  };

  const xml = buildFatturaPaXml(legacyInvoice);
  assert.match(xml, /<PrezzoUnitario>6\.12<\/PrezzoUnitario>/);
});
