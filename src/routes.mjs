// Kept apart from server.mjs so the tests can run the routes against a stand-in facilitator, without a network.
//
// @x402/express verifies a payment first and settles it only when the answer is below 400. Every request that gets
// no verdict must therefore end in 4xx or 5xx, or the buyer pays for nothing. X402-11 checks this on the chain.
import express from "express";
import { paymentMiddlewareFromConfig } from "@x402/express";
import { ExactStellarScheme } from "@x402/stellar/exact/server";
import { QrisError, checkQris } from "./qris.mjs";
import { RequestError, readRequest } from "./request.mjs";

export const PRICE = "$0.01";
export const LIFETIME_SECONDS = 60; // X402-11 waits for a signed payment to expire and needs 30 to 300
export const ROUTE = "/check";

export function createRoutes({ facilitatorClient, network, payTo }) {
  const router = express.Router();

  router.get("/health", (_req, res) => res.json({ ok: true, network }));

  router.use(
    paymentMiddlewareFromConfig(
      {
        [`POST ${ROUTE}`]: {
          accepts: { scheme: "exact", price: PRICE, network, payTo, maxTimeoutSeconds: LIFETIME_SECONDS },
          description: "Reads a QRIS payment code and compares it with the merchant and amount the payer expects.",
          mimeType: "application/json",
        },
      },
      facilitatorClient,
      [{ network, server: new ExactStellarScheme() }],
    ),
  );

  router.post(ROUTE, express.json({ limit: "16kb" }), (req, res) => {
    try {
      const { payload, expected } = readRequest(req.body);
      return res.json(checkQris(payload, expected));
    } catch (error) {
      if (error instanceof RequestError) return res.status(400).json({ error: error.message });
      if (error instanceof QrisError) return res.status(422).json({ error: error.message });
      throw error;
    }
  });

  // Express would answer with a stack trace.
  router.use((error, _req, res, _next) => {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 500 ? error.status : 500;
    res.status(status).json({ error: status === 500 ? "internal error" : "bad request" });
  });

  return router;
}
