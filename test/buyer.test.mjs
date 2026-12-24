import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { NotSignedError, buyCheck } from "../src/buyer.mjs";

async function askSeller(statuses) {
  let asked = 0;
  const server = http.createServer((_req, res) => {
    res.statusCode = statuses[Math.min(asked, statuses.length - 1)];
    asked += 1;
    res.end("{}");
  }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const error = await buyCheck({ url: `http://127.0.0.1:${server.address().port}`, body: "{}", secret: "unused", limits: {} }).catch((caught) => caught);
  await new Promise((resolve) => server.close(resolve));
  return { error, asked };
}

test("a price request that fails on the server is asked again", async () => {
  const { error, asked } = await askSeller([502, 502, 404]);
  assert.equal(asked, 3);
  assert.ok(error instanceof NotSignedError);
  assert.match(error.message, /404/);
});

test("a refused price request is not asked again", async () => {
  assert.equal((await askSeller([404])).asked, 1);
});

test("a seller that keeps failing is given up on, with nothing signed", async () => {
  const { error, asked } = await askSeller([502]);
  assert.equal(asked, 4);
  assert.ok(error instanceof NotSignedError);
});
