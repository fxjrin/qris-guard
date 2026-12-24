// Starts the seller: the paid route POST /check (src/routes.mjs) and the web page (src/site.mjs).
//
// The receiving address is read from wasit.config.json, so the seller and Wasit always agree. The facilitator settles
// payments and pays the network fee, so selling needs no Stellar secret key. Only the page's optional test buyer has
// one, and only on testnet.
import fs from "node:fs";
import express from "express";
import { HTTPFacilitatorClient } from "@x402/core/server";
import { USDC_TESTNET_ADDRESS } from "@x402/stellar";
import { LIFETIME_SECONDS, PRICE, ROUTE, createRoutes } from "./src/routes.mjs";
import { createSite } from "./src/site.mjs";
import { SettingsError, chooseFacilitator, payToFor, readDemoSecret, readListen, readNetwork } from "./src/settings.mjs";

function stop(message) {
  console.error(`seller: ${message}`);
  process.exit(2);
}

let network, facilitator, payTo, environmentName, listen, demoSecret;
try {
  network = readNetwork(process.env);
  facilitator = chooseFacilitator(network, process.env.OZ_API_KEY);
  // Removed from process.env so nothing this code starts inherits it. The operating system still shows the
  // environment the process was started with to the same user (and so does the npm process that started it).
  delete process.env.OZ_API_KEY;
  demoSecret = readDemoSecret(process.env, network);
  delete process.env.DEMO_PAYER_SECRET;
  const config = JSON.parse(fs.readFileSync(new URL("./wasit.config.json", import.meta.url), "utf8"));
  ({ payTo, environment: environmentName } = payToFor(config, network));
  listen = readListen(process.env, network);
} catch (error) {
  if (error instanceof SettingsError) stop(error.message);
  if (error instanceof SyntaxError) stop("wasit.config.json is not valid JSON.");
  throw error;
}

const facilitatorClient = new HTTPFacilitatorClient({
  url: facilitator.url,
  ...(facilitator.apiKey === undefined
    ? {}
    : {
        createAuthHeaders: async () => {
          const header = { Authorization: `Bearer ${facilitator.apiKey}` };
          return { verify: header, settle: header, supported: header };
        },
      }),
});

// Before listening: the facilitator must answer with this key and list this network.
let supported;
try {
  supported = await facilitatorClient.getSupported();
} catch (error) {
  const reason = String(error?.message ?? error).slice(0, 200);
  stop(
    `the facilitator ${facilitator.url} did not answer /supported (${reason}). ` +
      "Is OZ_API_KEY the key for this network? A testnet key does not work on mainnet, and the reverse.",
  );
}
const kind = (supported.kinds ?? []).find((k) => k.network === network && k.scheme === "exact");
if (!kind) stop(`the facilitator ${facilitator.url} does not list ${network} with the exact scheme.`);
console.log(
  `seller: facilitator ${facilitator.name}, ${facilitator.url}: ${network} exact, x402 v${kind.x402Version}, ` +
    `fees sponsored: ${kind.extra?.areFeesSponsored === true ? "yes" : "no"}`,
);

const app = express();
app.disable("x-powered-by");
// On Vercel the page's buyer pays through the public address, because a function has no port of its own
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
if (productionHost) app.set("trust proxy", 1); // the 402 offer names the https address the caller used
const demo = demoSecret && {
  secret: demoSecret,
  url: `${productionHost ? `https://${productionHost}` : `http://127.0.0.1:${listen.port}`}${ROUTE}`,
  limits: { network, asset: USDC_TESTNET_ADDRESS, payTo, maxAmount: 100000n },
};
app.use(createSite({ demo }));
app.use(createRoutes({ facilitatorClient, network, payTo }));
app.listen(listen.port, listen.host, () => {
  console.log(
    `seller ready on http://${listen.host}:${listen.port}${ROUTE} (POST, ${PRICE}, ${network}, ` +
      `lifetime ${LIFETIME_SECONDS} s); payTo ${payTo} (pinned in wasit.config.json: ${environmentName})`,
  );
});
