import path from "node:path";
import express from "express";
import { NotSignedError, buyCheck } from "./buyer.mjs";

const root = path.resolve(import.meta.dirname, "..");
const MAX_PURCHASES = 200; // per start of the server, so a public page cannot drain the test payer

/**
 * The web page and the test buyer behind its button. The buyer pays the real paid route like any other agent.
 *
 * @param demo - the buyer's secret, seller URL and signing limits, or null when buying from the page is off
 */
export function createSite({ demo, buy = buyCheck }) {
  const router = express.Router();
  let purchases = 0;
  let busy = false;

  router.use((_req, res, next) => {
    res.set({
      // vercel.json repeats these for the files Vercel serves without this router
      "content-security-policy": "default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
      "cross-origin-opener-policy": "same-origin",
    });
    next();
  });

  router.get("/demo", (_req, res) => res.json({ buying: demo !== null }));

  router.post("/demo/buy", express.json({ limit: "16kb" }), async (req, res) => {
    if (demo === null) return res.status(503).json({ error: "Buying from this page is off on this server." });
    if (purchases >= MAX_PURCHASES) return res.status(429).json({ error: "The test wallet reached its limit for now." });
    if (busy) return res.status(429).json({ error: "Another check is being paid. Try again in a few seconds." });
    busy = true;
    purchases += 1;
    try {
      const { status, answer, transaction } = await buy({ ...demo, body: JSON.stringify(req.body ?? {}) });
      if (transaction !== null) return res.json({ ...answer, transaction });
      if (status === 400 || status === 422) return res.status(status).json({ error: answer.error, charged: false });
      return res.status(502).json({ error: "The payment did not go through. Try again." });
    } catch (error) {
      console.error(`demo buyer: ${error instanceof NotSignedError ? "refused to sign: " : ""}${error.message}`);
      return res.status(502).json({ error: "The payment did not go through. Try again." });
    } finally {
      busy = false;
    }
  });

  router.use("/examples", express.static(path.join(root, "examples")));
  router.use("/vendor/jsqr.js", express.static(path.join(root, "node_modules/jsqr/dist/jsQR.js")));
  router.use(express.static(path.join(root, "public")));
  return router;
}
