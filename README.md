# QRIS Guard

[![Wasit](https://github.com/fxjrin/qris-guard/actions/workflows/wasit.yml/badge.svg?branch=main)](https://github.com/fxjrin/qris-guard/actions/workflows/wasit.yml)

![A QRIS stand on a shop counter, with another shop's code half stuck over the real one](public/images/share.jpg)

A paid x402 service on Stellar that checks a QRIS payment code before an agent pays it.

QRIS is Indonesia's national QR payment standard. A known scam puts a sticker with another merchant's code over the
real one. A person may notice the wrong name on the phone. An agent only sees a string of digits and letters.

An agent sends the text inside the code and what it expects to pay, pays $0.01 in USDC, and gets a verdict: `ok`,
`caution` or `do_not_pay`, with the reasons.

- **Try it:** [qris-guard.vercel.app](https://qris-guard.vercel.app), in English or Indonesian. The page buys real checks
  with test money on Stellar testnet, so you need no wallet.
- **Watch it:** [the demo and the Wasit session](https://youtu.be/20vDg_WW9YI), 88 seconds.
- **On mainnet:** `POST https://qris-guard-mainnet.vercel.app/check` costs $0.01 in real USDC.
- **Test results:** Wasit passes X402-01 to X402-11 on Stellar testnet and on mainnet, where it
  [paid $0.01](https://stellar.expert/explorer/public/tx/ea85b6a86b9628bc4d2a170acb1c3544c60ac20ab23fb516bad6eccf70f85734) for one check. The full output is in
  [docs/ux-session.md](docs/ux-session.md).

## Request and answer

`POST /check`

```json
{
  "payload": "00020101021226410015COM.EXAMPLE.WWW...6304B471",
  "expected": { "merchantName": "Warung Contoh", "nmid": "ID0000000000001", "amountRupiah": 25000 }
}
```

`payload` is required. Everything in `expected` is optional, and must come from somewhere other than the code itself,
such as an invoice or an earlier payment. The NMID is the merchant's national ID, usually printed under the code.

For a code that belongs to another merchant (shortened):

```json
{
  "verdict": "do_not_pay",
  "findings": [
    { "level": "stop", "code": "nmid-mismatch", "message": "The NMID is ID0000000000002, not ID0000000000001." },
    { "level": "stop", "code": "name-mismatch", "message": "The code pays \"TOKO LAIN\", not \"Warung Contoh\"." }
  ],
  "qris": { "merchant": { "name": "TOKO LAIN", "city": "BANJARMASIN" }, "type": "dynamic", "amountRupiah": 25000 }
}
```

| Verdict | Given when |
| --- | --- |
| `do_not_pay` | The checksum is wrong, a tag is repeated, the currency or country is not Indonesian, or the NMID, name or amount differs |
| `caution` | The name matches only partly, nothing was given to compare the merchant with, a tip is added, or the code type and amount disagree |
| `ok` | The code is intact and the expected name or NMID matches |

A bad request gets `400` and text that is not a readable QRIS code gets `422`. Neither is charged.

## Limits

- `ok` means the code is intact and matches what you expected. It does not mean the merchant is honest or registered:
  the service does not look anything up in the national merchant registry.
- The checksum catches edits and misreads. Anyone who makes a new code can compute a correct one, so the expected
  name or NMID is what catches a swapped sticker.
- The paid route reads the text of a code, not a picture.

## Run it

You need Node 22 or later.

```sh
npm ci
npm test
npm start
```

The seller listens on `http://127.0.0.1:4413` on Stellar testnet and needs no key. Selling needs no Stellar secret key: the
facilitator settles each payment to the address pinned in `wasit.config.json`. To receive the payments yourself, put
your own testnet address there. It needs a USDC trustline.

Open `http://127.0.0.1:4413` for the web page: pick a sample, upload a photo of a QRIS code or paste its text, and buy
a check. The photo is read in the browser and never uploaded. The button needs a test buyer on the server, because no
key belongs in a web page:

```sh
printf 'Testnet payer secret: '; read -rs DEMO_PAYER_SECRET; echo; export DEMO_PAYER_SECRET
npm start
```

The test buyer pays the real route on testnet, one check at a time and at most 200 per start. The server refuses to
start with it on mainnet.

## Buy a verdict from the terminal

`agent/buy.mjs` is a small buyer for testnet. It signs only if the offer has the pinned address, testnet USDC and a
price of at most $0.01. It exits with 0 only when the verdict is `ok`, so a script can stop before paying the merchant.

With the seller running, in a second terminal:

```sh
printf 'Testnet payer secret: '; read -rs STELLAR_PRIVATE_KEY; echo; export STELLAR_PRIVATE_KEY
npm run agent -- examples/matching.json
npm run agent -- examples/swapped.json
npm run agent -- examples/edited-amount.json
npm run agent -- examples/cut-off.json
unset STELLAR_PRIVATE_KEY
```

Use a payer made only for testing, with testnet USDC. All merchants in `examples/` are invented.

## Wasit

[Wasit](https://github.com/wasit-labs/wasit) plays the paying agent and confirms on the chain that payments behave.
`wasit.config.json` pins the receiving address and the USDC contract, and holds one valid request and one that must be
refused: a QRIS code that was cut off. X402-11 proves that this refused request is not charged.

```sh
# X402-01 to X402-05 on testnet, no payment
npx -y @wasit-dev/cli@0.8.0 run --read-only --start

# X402-01 to X402-11 on testnet, with STELLAR_PRIVATE_KEY set to a testnet payer
npx -y @wasit-dev/cli@0.8.0 run --start
```

For the read-only checks on mainnet, set `OZ_API_KEY` to an OpenZeppelin mainnet key and start the seller with
`X402_NETWORK=stellar:pubnet npm start`. Then, in a second terminal:

```sh
npx -y @wasit-dev/cli@0.8.0 run --read-only --env mainnet
```

`.github/workflows/wasit.yml` runs the free checks on every pull request. On a push to `main` it runs the payment
checks on testnet and the read-only checks on mainnet, using the secrets `WASIT_TESTNET_PAYER` and
`OZ_MAINNET_API_KEY`.

## What was built here

The project started from [wasit-starter](https://github.com/wasit-labs/wasit-starter), which provides the server, the
settings and the workflow. Built during the workshop, December 22 to 24, 2026: the QRIS reader and its checks
(`src/qris.mjs`, `src/request.mjs`), the paid route, the buyer (`src/buyer.mjs`, `agent/`), the web page
(`src/site.mjs`, `public/`), the examples and their tests.

## License

MIT. See `LICENSE`. The Plus Jakarta Sans font in `public/fonts` is under the SIL Open Font License.

The QRIS and GPN logos on the sample prints are public domain files from Wikimedia Commons, and the marks belong to their
owners. This project is not affiliated with Bank Indonesia, ASPI or GPN.
