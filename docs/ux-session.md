# Using Wasit on QRIS Guard

Notes of the session on 2026-12-24, on macOS with Node 24 and Wasit 0.8.0. The output is complete, except
that transaction hashes are shown as links. A [recording](https://youtu.be/20vDg_WW9YI) shows the same commands, run again later that day.

## 1. The free checks on testnet

2026-12-24 11:57 UTC, 3 seconds. No key, no payment. X402-01 to X402-05 pass.

```text
$ npx -y @wasit-dev/cli@0.8.0 run --read-only --start
[service] 
[service] > qris-guard@0.1.0 start
[service] > node server.mjs
[service] 
[service] seller: facilitator x402.org (public, testnet only, no key), https://www.x402.org/facilitator: stellar:testnet exact, x402 v2, fees sponsored: yes
[service] seller ready on http://127.0.0.1:4413/check (POST, $0.01, stellar:testnet, lifetime 60 s); payTo GBXWEN7NNI7IFD5SN6NX5KRYWGPGOP7NLYKR66MSRMTFKE4HGVKVYP4F (pinned in wasit.config.json: testnet)
Environment testnet: http://127.0.0.1:4413
Network: stellar:testnet (test network)
Endpoints: 1
  check  x402  POST /check
Tier: read-only. The payment checks were not run, and nothing was signed.

check  x402  POST /check: conformant
  PASS  X402-01  402 Response Status
        Server responded with 402 as required.
  PASS  X402-02  Payment Header Present
        Payment header found.
  PASS  X402-03  Header Payload Decodable
        Header decoded to valid JSON.
  PASS  X402-04  Required Fields Present
        All required v2 fields present.
  PASS  X402-05  Network Identifier Valid
        Network identifier "stellar:testnet" is valid.
  SKIP  X402-06, X402-07, X402-08, X402-09, X402-10, X402-11
        Skipped: the read-only tier makes no payment and signs nothing; this check needs a payer key and the payment tier

Summary: 1 graded.
Result: 1 graded (exit 0).
```

## 2. The payment checks on testnet

2026-12-24 11:57 UTC, 118 seconds, with `STELLAR_PRIVATE_KEY` set to a payer made only for testnet. X402-01 to X402-11 pass.

```text
$ npx -y @wasit-dev/cli@0.8.0 run --start
[service] 
[service] > qris-guard@0.1.0 start
[service] > node server.mjs
[service] 
[service] seller: facilitator x402.org (public, testnet only, no key), https://www.x402.org/facilitator: stellar:testnet exact, x402 v2, fees sponsored: yes
[service] seller ready on http://127.0.0.1:4413/check (POST, $0.01, stellar:testnet, lifetime 60 s); payTo GBXWEN7NNI7IFD5SN6NX5KRYWGPGOP7NLYKR66MSRMTFKE4HGVKVYP4F (pinned in wasit.config.json: testnet)
Payment tier on stellar:testnet (test network): test funds. Payer GDV2MBLXSYJTNQN4TJ3GUD3LIGFV4FRMHKHFPURD2W34H4FZ5QZYU2D7; at most $1.00 per payment; this run could spend up to $0.045 of the $5.00 cap.
Caps: $1.00 a payment, $5.00 this run.
Pinned: payTo GBXWEN7NNI7IFD5SN6NX5KRYWGPGOP7NLYKR66MSRMTFKE4HGVKVYP4F, asset CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA.
  check: pays "GBXWEN7NNI7IFD5SN6NX5KRYWGPGOP7NLYKR66MSRMTFKE4HGVKVYP4F" in "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA", up to $0.045
    X402-06 100000, X402-07 100000, X402-09 50000, X402-10 100000, X402-11 100000 (base units)
Worst case: $0.045 of $5.00.
X402-11: the payment was sent with the request the service must refuse (HTTP 422); reading the chain once a ledger until its authorization expires at ledger 6417985, for at most 360 s.
Environment testnet: http://127.0.0.1:4413
Network: stellar:testnet (test network)
Endpoints: 1
  check  x402  POST /check
Tier: payment on stellar:testnet. The run charged $0.045 of the $5.00 cap, at most $1.00 a payment; every signature is counted as if it settled.

check  x402  POST /check: conformant
  PASS  X402-01  402 Response Status
        Server responded with 402 as required.
  PASS  X402-02  Payment Header Present
        Payment header found.
  PASS  X402-03  Header Payload Decodable
        Header decoded to valid JSON.
  PASS  X402-04  Required Fields Present
        All required v2 fields present.
  PASS  X402-05  Network Identifier Valid
        Network identifier "stellar:testnet" is valid.
  PASS  X402-06  Signature Resubmit Accepted
        Valid payment accepted (HTTP 200) and settled on-chain for exactly the advertised 100000 base units of CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA to GBXWEN7NNI7IFD5SN6NX5KRYWGPGOP7NLYKR66MSRMTFKE4HGVKVYP4F, verified from the transfer event (tx https://stellar.expert/explorer/testnet/tx/8de6936b5e4b5b51fc6b7c27eceb29fc29a7612af6e35b1811871b1dc6249923).
  PASS  X402-07  Invalid Signature Rejected
        Payment with a corrupted authorization signature correctly rejected (HTTP 402: invalid_exact_stellar_payload_simulation_failed).
  PASS  X402-08  Payment Replay Rejected
        The same payment, sent again, was refused (HTTP 402: invalid_exact_stellar_payload_simulation_failed).
  PASS  X402-09  Underpayment Rejected
        A validly signed payment for 50000 of the advertised 100000 base units was refused (HTTP 402: invalid_exact_stellar_payload_wrong_amount).
  PASS  X402-10  Expired Authorization Rejected
        A payment whose authorization had expired was refused (HTTP 402: invalid_exact_stellar_payload_simulation_failed).
  PASS  X402-11  Rejected Request Not Settled
        The request the config declares invalid was refused (HTTP 422: payload: expected a tag and a length at position 57), and the payment was not taken: its authorization expired at ledger 6417985 unused (read at ledger 6417986, in the same read that found X402-06's used authorization); no transfer of it to payTo was recorded, and the payer's balance did not fall by it.

Summary: 1 graded.
Result: 1 graded (exit 0).
```

About a minute in, the run says that X402-11 is waiting for an authorization to expire. The results print together at the end.

## 3. The free checks on mainnet

2026-12-24 12:51 UTC. The seller ran on this Mac with `X402_NETWORK=stellar:pubnet` and an OpenZeppelin key in its
environment. Nothing was signed or paid. X402-01 to X402-05 pass.

```text
$ npx -y @wasit-dev/cli@0.8.0 run --read-only --env mainnet
Environment mainnet: http://127.0.0.1:4414
Network: stellar:pubnet (mainnet)
RPC: https://mainnet.sorobanrpc.com (origin only)
Per-run cap: $1
Endpoints: 1
  check  x402  POST /check
Tier: read-only. The payment checks were not run, and nothing was signed.

check  x402  POST /check: conformant
  PASS  X402-01  402 Response Status
        Server responded with 402 as required.
  PASS  X402-02  Payment Header Present
        Payment header found.
  PASS  X402-03  Header Payload Decodable
        Header decoded to valid JSON.
  PASS  X402-04  Required Fields Present
        All required v2 fields present.
  PASS  X402-05  Network Identifier Valid
        Network identifier "stellar:pubnet" is valid.
  SKIP  X402-06, X402-07, X402-08, X402-09, X402-10, X402-11
        Skipped: the read-only tier makes no payment and signs nothing; this check needs a payer key and the payment tier

Summary: 1 graded.
Result: 1 graded (exit 0).
```

## 4. The paid checks on mainnet

2026-12-27, 09:41 to 09:43 UTC, with real USDC. The seller ran on this Mac. The payer is an account made for this run, and
the receiving address belongs to Wasit Labs, who sent the funds. X402-01 to X402-11 pass, and one payment of 0.01 USDC
settled: [the transaction](https://stellar.expert/explorer/public/tx/ea85b6a86b9628bc4d2a170acb1c3544c60ac20ab23fb516bad6eccf70f85734).

```text
$ npx -y @wasit-dev/cli@0.8.0 run --mainnet --env mainnet --ledger-dir ~/Developer/center/qris-guard/mainnet/ledgers
MAINNET RUN on stellar:pubnet: real funds. Payer GAOCQDACD6AIT6VHNYKIXZQPETNAC7W27HGFCVEEHEXFSV74KZADHK7W; pays only GDAQ5TDRWB2GJ5OKN4QZKGJDUKZ5MTUTQNO2H6SD3RIMMZXIGQI2RBCA in USDC; at most $1.00 per payment; at most $1.00 this run. The plan is read next; nothing is signed before it passes.
MAINNET RUN on stellar:pubnet: real funds. Payer GAOCQDACD6AIT6VHNYKIXZQPETNAC7W27HGFCVEEHEXFSV74KZADHK7W; pays only GDAQ5TDRWB2GJ5OKN4QZKGJDUKZ5MTUTQNO2H6SD3RIMMZXIGQI2RBCA in USDC; at most $1.00 per payment; this run could spend up to $0.045 of the $1.00 cap.
Caps: $1.00 a payment, $1.00 this run (maxRunUsd).
Pinned: payTo GDAQ5TDRWB2GJ5OKN4QZKGJDUKZ5MTUTQNO2H6SD3RIMMZXIGQI2RBCA, asset CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75.
Mainnet: payer GAOCQDACD6AIT6VHNYKIXZQPETNAC7W27HGFCVEEHEXFSV74KZADHK7W holds $0.10 in USDC (1000000 base units, the RPC and public Horizon agree) and 20000900 stroops of XLM.
Mainnet: hosts contacted beside the service: the RPC https://mainnet.sorobanrpc.com and public Horizon https://horizon.stellar.org; latest ledger 66214605 (RPC) and 66214605 (Horizon).
Mainnet: funds: the payer holds $0.10 in USDC; this run needs at least $0.02 to finish its checks (the prices, $0.01, plus the highest price again, $0.01): $0.08 above it; worst case $0.045.
  check at http://127.0.0.1:4414/check: pays "GDAQ5TDRWB2GJ5OKN4QZKGJDUKZ5MTUTQNO2H6SD3RIMMZXIGQI2RBCA" in "CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75", up to $0.045
    X402-06 100000, X402-07 100000, X402-09 50000, X402-10 100000, X402-11 100000 (base units)
Worst case: $0.045 of $1.00.
Ledger: ~/Developer/center/qris-guard/mainnet/ledgers/wasit-ledger-2026-12-27T09-41-43.738Z.json: every signature is written there before the key signs.
X402-11: the payment was sent with the request the service must refuse (HTTP 422); reading the chain once a ledger until its authorization expires at ledger 66214627, for at most 360 s.
Waiting until ledger 66214627 has closed: every authorization this run signed has expired by then. Then the payer's balances after are read on public Horizon.
Ledger: consistent: the payer's USDC went down by exactly the settlements this run verified (100000 base units), and its XLM did not move. ~/Developer/center/qris-guard/mainnet/ledgers/wasit-ledger-2026-12-27T09-41-43.738Z.json
Environment mainnet: http://127.0.0.1:4414
Network: stellar:pubnet (mainnet)
RPC: https://mainnet.sorobanrpc.com (origin only)
Per-run cap: $1
Endpoints: 1
  check  x402  POST /check
Tier: MAINNET payment on stellar:pubnet: real funds. The run charged $0.045 of the $1.00 cap, at most $1.00 a payment; every signature is counted as if it settled.

check  x402  POST /check: conformant
  PASS  X402-01  402 Response Status
        Server responded with 402 as required.
  PASS  X402-02  Payment Header Present
        Payment header found.
  PASS  X402-03  Header Payload Decodable
        Header decoded to valid JSON.
  PASS  X402-04  Required Fields Present
        All required v2 fields present.
  PASS  X402-05  Network Identifier Valid
        Network identifier "stellar:pubnet" is valid.
  PASS  X402-06  Signature Resubmit Accepted
        Valid payment accepted (HTTP 200) and settled on-chain for exactly the advertised 100000 base units of CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75 to GDAQ5TDRWB2GJ5OKN4QZKGJDUKZ5MTUTQNO2H6SD3RIMMZXIGQI2RBCA, verified from the transfer event (tx https://stellar.expert/explorer/public/tx/ea85b6a86b9628bc4d2a170acb1c3544c60ac20ab23fb516bad6eccf70f85734).
  PASS  X402-07  Invalid Signature Rejected
        Payment with a corrupted authorization signature correctly rejected (HTTP 402: invalid_exact_stellar_payload_simulation_failed).
  PASS  X402-08  Payment Replay Rejected
        The same payment, sent again, was refused (HTTP 402: invalid_exact_stellar_payload_simulation_failed).
  PASS  X402-09  Underpayment Rejected
        A validly signed payment for 50000 of the advertised 100000 base units was refused (HTTP 402: invalid_exact_stellar_payload_wrong_amount).
  PASS  X402-10  Expired Authorization Rejected
        A payment whose authorization had expired was refused (HTTP 402: invalid_exact_stellar_payload_auth_already_expired).
  PASS  X402-11  Rejected Request Not Settled
        The request the config declares invalid was refused (HTTP 422: payload: expected a tag and a length at position 57), and the payment was not taken: its authorization expired at ledger 66214627 unused (read at ledger 66214628, in the same read that found X402-06's used authorization); no transfer of it to payTo was recorded, and the payer's balance did not fall by it.

Summary: 1 graded.
Note: Run ledger wasit-ledger-2026-12-27T09-41-43.738Z.json: consistent with the payer's balances on public Horizon.
Result: 1 graded (exit 0).
```

## What got in the way

- The first run printed 42 lines of npm `ERESOLVE` warnings before the first line from Wasit, because `@stellar/mpp` 0.7.1
  asks for older versions of `@stellar/stellar-sdk` and `mppx`. Later runs used the npm cache and were clean.
- `npm audit` reported 3 high severity vulnerabilities in the starter's packages. All came from axios under
  `@stellar/stellar-sdk` 16.4.1. An npm override to axios 1.23.0 brings it to 0, and all 11 checks still pass.
- One CI run on `main` failed at X402-10 with `Check could not run (harness): XDR Read Error: exceeded max decoding
  depth`, while the other 10 checks passed. [The same run](https://github.com/fxjrin/qris-guard/actions/runs/51590060942)
  passed all 11 when the job was started again without a change. The cause is not known.

## What was tried

- The first idea for the refused request was a body without a code. A QRIS code cut off in the middle is closer to what
  goes wrong in practice, so X402-11 sends that instead.
- Test USDC came from the testnet exchange: 2 USDC cost about 1 test XLM, so the faucet was not needed.
