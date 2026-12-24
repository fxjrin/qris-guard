import { setTimeout } from "node:timers/promises";
import { x402Client, x402HTTPClient } from "@x402/core/client";
import { createEd25519Signer } from "@x402/stellar";
import { ExactStellarScheme } from "@x402/stellar/exact/client";
import { offerProblem } from "./offer.mjs";

const OFFER_TRIES = 4;

/** Thrown when the buyer stops before it signs anything. */
export class NotSignedError extends Error {}

/**
 * Buys one check over x402 and returns the seller's status, its answer and the settling transaction, if any.
 *
 * @param body - the JSON text to send, the same for the unpaid and the paid request
 * @param limits - the only offer the buyer signs: network, asset, payTo and maxAmount
 */
export async function buyCheck({ url, body, secret, limits }) {
  const post = (headers = {}) =>
    fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body, signal: AbortSignal.timeout(60_000) });

  // Nothing is signed yet, so asking for the price again is safe. A seller that just woke up can fail once.
  let offered = await post();
  for (let tries = 1; offered.status >= 500 && tries < OFFER_TRIES; tries += 1) {
    await setTimeout(tries * 500);
    offered = await post();
  }
  if (offered.status !== 402) throw new NotSignedError(`the seller answered ${offered.status}, not 402`);
  const signer = createEd25519Signer(secret, limits.network);
  const http = new x402HTTPClient(new x402Client().register(limits.network, new ExactStellarScheme(signer)));
  const required = http.getPaymentRequiredResponse((name) => offered.headers.get(name));
  const problem = offerProblem(required, limits);
  if (problem) throw new NotSignedError(problem);

  const payment = await http.createPaymentPayload(required);
  const response = await post(http.encodePaymentSignatureHeader(payment));
  const answer = await response.json().catch(() => ({}));
  const transaction = response.ok ? http.getPaymentSettleResponse((name) => response.headers.get(name)).transaction : null;
  return { status: response.status, answer, transaction };
}
