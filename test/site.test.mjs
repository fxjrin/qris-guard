import test from "node:test";
import assert from "node:assert/strict";
import { Keypair } from "@stellar/stellar-sdk";
import express from "express";
import { NotSignedError } from "../src/buyer.mjs";
import { SettingsError, readDemoSecret } from "../src/settings.mjs";
import { createSite } from "../src/site.mjs";

async function withSite(options, run) {
  const server = express().use(createSite(options)).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const buyFrom = (base) => fetch(`${base}/demo/buy`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
const demo = { secret: "unused", url: "unused", limits: {} };

test("the page, its script, its samples and the QR reader are served", async () => {
  await withSite({ demo: null }, async (base) => {
    for (const file of ["/", "/app.js", "/i18n.js", "/styles.css", "/vendor/jsqr.js", "/examples/swapped.json", "/samples/swapped.svg"]) {
      assert.equal((await fetch(base + file)).status, 200, file);
    }
    for (const file of ["/wasit.config.json", "/server.mjs", "/examples/../package.json"]) {
      assert.equal((await fetch(base + file)).status, 404, file);
    }
  });
});

test("without a test payer, the page cannot buy", async () => {
  await withSite({ demo: null }, async (base) => {
    assert.deepEqual(await (await fetch(`${base}/demo`)).json(), { buying: false });
    assert.equal((await buyFrom(base)).status, 503);
  });
});

test("the page gets the verdict with its transaction, or the reason it was not charged", async () => {
  await withSite({ demo, buy: async () => ({ status: 200, answer: { verdict: "ok" }, transaction: "abc" }) }, async (base) => {
    assert.deepEqual(await (await buyFrom(base)).json(), { verdict: "ok", transaction: "abc" });
  });
  await withSite({ demo, buy: async () => ({ status: 422, answer: { error: "cut off" }, transaction: null }) }, async (base) => {
    const refused = await buyFrom(base);
    assert.equal(refused.status, 422);
    assert.deepEqual(await refused.json(), { error: "cut off", charged: false });
  });
});

test("a failed purchase frees the buyer for the next one and hides the reason", async () => {
  const buy = async () => { throw new NotSignedError("payTo changed"); };
  await withSite({ demo, buy }, async (base) => {
    for (let i = 0; i < 2; i += 1) {
      const failed = await buyFrom(base);
      assert.equal(failed.status, 502);
      assert.doesNotMatch(await failed.text(), /payTo/);
    }
  });
});

test("one purchase at a time", async () => {
  let finish;
  const buy = () => new Promise((resolve) => { finish = () => resolve({ status: 200, answer: {}, transaction: "abc" }); });
  await withSite({ demo, buy }, async (base) => {
    const first = buyFrom(base);
    while (!finish) await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal((await buyFrom(base)).status, 429);
    finish();
    assert.equal((await first).status, 200);
  });
});

test("the test payer is refused on mainnet and when it is not a key", () => {
  const secret = Keypair.random().secret();
  assert.equal(readDemoSecret({}, "stellar:pubnet"), null);
  assert.equal(readDemoSecret({ DEMO_PAYER_SECRET: secret }, "stellar:testnet"), secret);
  assert.throws(() => readDemoSecret({ DEMO_PAYER_SECRET: secret }, "stellar:pubnet"), SettingsError);
  assert.throws(() => readDemoSecret({ DEMO_PAYER_SECRET: "nope" }, "stellar:testnet"), SettingsError);
});
