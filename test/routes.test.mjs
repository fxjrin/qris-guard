// The money path of the paid route, against a stand-in facilitator that counts what it is asked to settle.
// Offline: nothing leaves this machine, nothing is signed.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";
import { decodePaymentRequiredHeader, encodePaymentSignatureHeader } from "@x402/core/http";
import express from "express";
import { LIFETIME_SECONDS, ROUTE, createRoutes } from "../src/routes.mjs";
import { sampleQris } from "./sample.mjs";

const USDC = {
  "stellar:testnet": "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
  "stellar:pubnet": "CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75",
};

function standInFacilitator(network) {
  const calls = { verify: 0, settle: 0 };
  const payer = Keypair.random().publicKey();
  return {
    calls,
    async getSupported() {
      return { kinds: [{ x402Version: 2, scheme: "exact", network, extra: { areFeesSponsored: true } }], extensions: [], signers: {} };
    },
    async verify() {
      calls.verify += 1;
      return { isValid: true, payer };
    },
    async settle() {
      calls.settle += 1;
      return { success: true, transaction: "stand-in-transaction", network, payer };
    },
  };
}

async function withSeller(network, run) {
  const payTo = Keypair.random().publicKey();
  const facilitator = standInFacilitator(network);
  const app = express().use(createRoutes({ facilitatorClient: facilitator, network, payTo })); // as server.mjs does
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const url = `http://127.0.0.1:${server.address().port}${ROUTE}`;
  try {
    await run({ url, payTo, facilitator });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function challenge(url) {
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  assert.equal(response.status, 402);
  return decodePaymentRequiredHeader(response.headers.get("payment-required"));
}

async function pay(url, required, body, contentType = "application/json") {
  const payload = { x402Version: 2, accepted: required.accepts[0], resource: required.resource, payload: { transaction: "AAAA" } };
  return fetch(url, {
    method: "POST",
    headers: { "content-type": contentType, "payment-signature": encodePaymentSignatureHeader(payload) },
    body,
  });
}

for (const network of ["stellar:testnet", "stellar:pubnet"]) {
  test(`${network}: the 402 asks for the configured payTo, network, USDC and lifetime`, async () => {
    await withSeller(network, async ({ url, payTo, facilitator }) => {
      const required = await challenge(url);
      assert.equal(required.accepts.length, 1);
      const [offer] = required.accepts;
      assert.equal(offer.scheme, "exact");
      assert.equal(offer.network, network);
      assert.equal(offer.payTo, payTo);
      assert.equal(offer.asset, USDC[network]);
      assert.equal(offer.amount, "100000");
      assert.equal(offer.maxTimeoutSeconds, LIFETIME_SECONDS);
      assert.deepEqual(facilitator.calls, { verify: 0, settle: 0 });
    });
  });
}

test("a readable code is answered 200 and settled once, whatever the verdict", async () => {
  await withSeller("stellar:testnet", async ({ url, facilitator }) => {
    const required = await challenge(url);
    const good = await pay(url, required, JSON.stringify({ payload: sampleQris(), expected: { merchantName: "Warung Contoh" } }));
    assert.equal(good.status, 200);
    assert.equal((await good.json()).verdict, "ok");
    assert.deepEqual(facilitator.calls, { verify: 1, settle: 1 });
    const swapped = await pay(url, required, JSON.stringify({ payload: sampleQris(), expected: { merchantName: "Toko Lain" } }));
    assert.equal(swapped.status, 200);
    assert.equal((await swapped.json()).verdict, "do_not_pay");
    assert.deepEqual(facilitator.calls, { verify: 2, settle: 2 });
  });
});

test("the request and the refused request in wasit.config.json behave as declared", async () => {
  const { endpoints } = JSON.parse(fs.readFileSync(new URL("../wasit.config.json", import.meta.url), "utf8"));
  const [endpoint] = endpoints;
  assert.equal(endpoint.path, ROUTE);
  await withSeller("stellar:testnet", async ({ url, facilitator }) => {
    const required = await challenge(url);
    const accepted = await pay(url, required, JSON.stringify(endpoint.body));
    assert.equal((await accepted.json()).verdict, "ok");
    const refused = await pay(url, required, JSON.stringify(endpoint.reject.body));
    assert.equal(refused.status, 422);
    assert.deepEqual(facilitator.calls, { verify: 2, settle: 1 });
  });
});

const payload = sampleQris();
const json = "application/json";
const refused = [
  ["a cut-off code", JSON.stringify({ payload: payload.slice(0, 60) }), json, 422],
  ["a code that is not QRIS", JSON.stringify({ payload: "https://example.com" }), json, 422],
  ["no payload", JSON.stringify({ note: "no payload here" }), json, 400],
  ["a payload that is not text", JSON.stringify({ payload: 123 }), json, 400],
  ["a misspelled expectation", JSON.stringify({ payload, expected: { merchantname: "Warung Contoh" } }), json, 400],
  ["an expected name without letters", JSON.stringify({ payload, expected: { merchantName: "--" } }), json, 400],
  ["an amount sent as text", JSON.stringify({ payload, expected: { amountRupiah: "25000" } }), json, 400],
  ["a body that is not JSON", "{not json", json, 400],
  ["a body over 16 KB", JSON.stringify({ payload: "x".repeat(17 * 1024) }), json, 413],
  ["a body that is not sent as JSON", "payload=x", "application/x-www-form-urlencoded", 400],
];
for (const [what, body, contentType, status] of refused) {
  test(`${what}: refused with ${status} after the payment is verified, and not settled`, async () => {
    await withSeller("stellar:testnet", async ({ url, facilitator }) => {
      const response = await pay(url, await challenge(url), body, contentType);
      assert.equal(response.status, status);
      assert.equal(facilitator.calls.verify, 1, "the payment was verified, so X402-11 has something to watch");
      assert.equal(facilitator.calls.settle, 0, "a refused request is not settled");
    });
  });
}

test("without a payment, the paid route answers 402 and the facilitator is not asked to settle", async () => {
  await withSeller("stellar:testnet", async ({ url, facilitator }) => {
    for (const path of ["", "/", "?x=1"]) {
      const response = await fetch(url + path, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      assert.equal(response.status, 402, `POST ${ROUTE}${path}`);
    }
    assert.equal(facilitator.calls.settle, 0);
  });
});

test("/health is free", async () => {
  await withSeller("stellar:testnet", async ({ url }) => {
    const response = await fetch(url.replace(ROUTE, "/health"));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, network: "stellar:testnet" });
  });
});
