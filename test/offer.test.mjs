import test from "node:test";
import assert from "node:assert/strict";
import { offerProblem } from "../src/offer.mjs";

const limits = { network: "stellar:testnet", asset: "USDC", payTo: "SELLER", maxAmount: 100000n };
const offer = { scheme: "exact", network: "stellar:testnet", asset: "USDC", payTo: "SELLER", amount: "100000" };

test("the agent signs only the offer it expects", () => {
  assert.equal(offerProblem({ accepts: [offer] }, limits), null);
  for (const change of [{ network: "stellar:pubnet" }, { asset: "OTHER" }, { payTo: "THIEF" }, { amount: "100001" }, { amount: "-1" }, { scheme: "upto" }]) {
    assert.notEqual(offerProblem({ accepts: [{ ...offer, ...change }] }, limits), null, JSON.stringify(change));
  }
  assert.notEqual(offerProblem({ accepts: [] }, limits), null);
  assert.notEqual(offerProblem({ accepts: [offer, offer] }, limits), null);
});
