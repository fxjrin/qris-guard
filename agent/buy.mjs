// A buyer for Stellar testnet: buys one verdict from QRIS Guard and exits 0 only when the verdict is "ok".
import fs from "node:fs";
import { USDC_TESTNET_ADDRESS } from "@x402/stellar";
import { NotSignedError, buyCheck } from "../src/buyer.mjs";

const url = process.env.QRIS_GUARD_URL ?? "http://127.0.0.1:4413/check";
const file = process.argv[2];
const secret = process.env.STELLAR_PRIVATE_KEY;

function stop(message) {
  console.error(`agent: ${message}`);
  process.exit(2);
}

if (!file) stop("usage: npm run agent -- examples/matching.json");
if (!secret) stop("set STELLAR_PRIVATE_KEY to a payer made only for testnet");

const config = JSON.parse(fs.readFileSync(new URL("../wasit.config.json", import.meta.url), "utf8"));
const { payTo } = config.environments.testnet.pinned;
const limits = { network: "stellar:testnet", asset: USDC_TESTNET_ADDRESS, payTo, maxAmount: 100000n };

let bought;
try {
  bought = await buyCheck({ url, body: fs.readFileSync(file, "utf8"), secret, limits });
} catch (error) {
  if (error instanceof NotSignedError) stop(`refused to sign: ${error.message}`);
  throw error;
}

const { status, answer, transaction } = bought;
if (transaction === null) stop(`no verdict, not charged (HTTP ${status}): ${answer.error ?? "payment refused"}`);
console.log(`verdict: ${answer.verdict}`);
console.log(`merchant: ${answer.qris.merchant.name}, ${answer.qris.merchant.city} (${answer.qris.merchant.nmid})`);
for (const finding of answer.findings) console.log(`  ${finding.level}: ${finding.message}`);
console.log(`paid: https://stellar.expert/explorer/testnet/tx/${transaction}`);
process.exitCode = answer.verdict === "ok" ? 0 : 1;
