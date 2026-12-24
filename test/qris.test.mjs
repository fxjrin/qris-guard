import test from "node:test";
import assert from "node:assert/strict";
import { QrisError, checkQris, compareNames, crc16, readQris } from "../src/qris.mjs";
import { sampleQris } from "./sample.mjs";

const codes = (result) => result.findings.map((finding) => finding.code);
const known = { merchantName: "Warung Contoh" };

test("crc16 gives the published check value", () => {
  assert.equal(crc16("123456789"), "29B1");
});

test("a static code is read field by field", () => {
  const qris = readQris(sampleQris());
  assert.deepEqual(qris.merchant, {
    name: "WARUNG CONTOH", city: "BANJARMASIN", postalCode: null, country: "ID",
    categoryCode: "5812", nmid: "ID0000000000001", criteria: "UMI",
  });
  assert.equal(qris.type, "static");
  assert.equal(qris.amountRupiah, null);
  assert.deepEqual(qris.issuers, ["COM.EXAMPLE.WWW"]);
  assert.equal(qris.checksum.valid, true);
});

test("a matching name or NMID is ok", () => {
  assert.equal(checkQris(sampleQris(), known).verdict, "ok");
  assert.equal(checkQris(sampleQris(), { nmid: "id0000000000001" }).verdict, "ok");
  assert.equal(checkQris(sampleQris({ type: "12", amount: "25000" }), { ...known, amountRupiah: 25000 }).verdict, "ok");
});

test("without an expected identity the verdict is never ok", () => {
  const result = checkQris(sampleQris(), { amountRupiah: 1000 });
  assert.equal(result.verdict, "caution");
  assert.deepEqual(codes(result), ["identity-not-compared"]);
});

test("a code of another merchant is stopped", () => {
  const swapped = sampleQris({ name: "TOKO LAIN", nmid: "ID0000000000002" });
  assert.deepEqual(codes(checkQris(swapped, known)), ["name-mismatch"]);
  assert.equal(checkQris(swapped, known).verdict, "do_not_pay");
  const sameName = sampleQris({ nmid: "ID0000000000002" });
  const result = checkQris(sameName, { ...known, nmid: "ID0000000000001" });
  assert.equal(result.verdict, "do_not_pay");
  assert.deepEqual(codes(result), ["nmid-mismatch"]);
});

test("a matching NMID turns a changed name into a caution", () => {
  const result = checkQris(sampleQris({ name: "TOKO LAIN" }), { ...known, nmid: "ID0000000000001" });
  assert.equal(result.verdict, "caution");
  assert.deepEqual(codes(result), ["name-mismatch"]);
});

test("one edited character breaks the checksum", () => {
  const result = checkQris(sampleQris().replace("CONTOH", "CONTOK"), { nmid: "ID0000000000001" });
  assert.equal(result.verdict, "do_not_pay");
  assert.deepEqual(codes(result), ["checksum-mismatch"]);
});

test("a repeated tag is stopped even with a valid checksum", () => {
  const result = checkQris(sampleQris({ extra: "5909TOKO LAIN" }), known);
  assert.equal(result.verdict, "do_not_pay");
  assert.deepEqual(codes(result), ["repeated-tag"]);
});

test("amount, type, tip, currency and characters are judged", () => {
  assert.deepEqual(codes(checkQris(sampleQris({ type: "12", amount: "250000" }), { ...known, amountRupiah: 25000 })), ["amount-mismatch"]);
  assert.deepEqual(codes(checkQris(sampleQris({ type: "12" }), known)), ["dynamic-without-amount"]);
  assert.deepEqual(codes(checkQris(sampleQris({ amount: "5000" }), known)), ["static-with-amount"]);
  assert.deepEqual(codes(checkQris(sampleQris({ extra: "55020256041000" }), known)), ["tip-added"]);
  assert.deepEqual(codes(checkQris(sampleQris({ currency: "840" }), known)), ["not-rupiah"]);
  const cyrillic = checkQris(sampleQris({ name: "W\u0410RUNG CONTOH" }), known);
  assert.deepEqual(codes(cyrillic), ["unusual-characters", "name-mismatch"]);
});

test("names: case, punctuation, the 25 character cut and partial names", () => {
  assert.equal(compareNames("WARUNG BU-SITI", "Warung Bu Siti"), "same");
  assert.equal(compareNames("RUMAH MAKAN PADANG SEDERH", "Rumah Makan Padang Sederhana"), "same");
  assert.equal(compareNames("RUMAH MAKAN", "Rumah Makan Padang"), "partial");
  assert.equal(compareNames("WARUNG CONTOH 2", "Warung Contoh"), "partial");
  assert.equal(compareNames("WARUNG LAIN", "Warung Contoh"), "different");
});

test("text that is not a readable QRIS code is refused", () => {
  const good = sampleQris();
  for (const bad of ["hello", "https://example.com", good.slice(0, 60), good.slice(0, -8), sampleQris({ gui: "COM.OTHER.QR" }), sampleQris({ amount: "1e5" })]) {
    assert.throws(() => readQris(bad), QrisError, bad);
  }
});
