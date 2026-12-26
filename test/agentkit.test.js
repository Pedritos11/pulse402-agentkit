// pulse402-agentkit test suite. No real USDC is spent: paid flows use a local mock x402
// server and throwaway keys.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { createWalletClient, http } from "viem";
import { base } from "viem/chains";
import { AgentKit, ViemWalletProvider } from "@coinbase/agentkit";
import { Pulse402ActionProvider, pulse402ActionProvider } from "../dist/index.js";
import { startMock402 } from "./mock-402-server.js";

import "./setup-analytics-stub.js";

const EXPECTED = [
  "pulse402_health",
  "pulse402_pump_regime",
  "pulse402_gatekeeper",
  "pulse402_wallet_sniper_profile",
  "pulse402_deployer_reputation",
  "pulse402_prediction_spreads",
  "pulse402_prediction_orderbook",
].map((n) => `Pulse402ActionProvider_${n}`);

const savedEnv = {};
before(() => {
  for (const k of ["PULSE402_PRIVATE_KEY", "X402_PRIVATE_KEY", "PULSE402_BASE_URL", "PULSE402_MAX_USD_PER_CALL"]) {
    savedEnv[k] = process.env[k];
    delete process.env[k];
  }
});
after(() => {
  for (const [k, v] of Object.entries(savedEnv)) if (v !== undefined) process.env[k] = v;
});

let cheap;
let expensive;
before(async () => {
  cheap = await startMock402({ amountAtomic: "10000" });
  expensive = await startMock402({ amountAtomic: "1000000" });
});
after(async () => {
  await cheap.close();
  await expensive.close();
});

// Minimal non-EVM wallet provider stand-in (e.g. a Solana wallet) so no signer is available.
const noSignerWallet = {
  getAddress: () => "So11111111111111111111111111111111111111112",
  getNetwork: () => ({ protocolFamily: "svm", networkId: "solana-mainnet" }),
  getName: () => "stub",
};

function actionsOf(provider, wallet = noSignerWallet) {
  return provider.getActions(wallet);
}
function action(provider, shortName, wallet = noSignerWallet) {
  const a = actionsOf(provider, wallet).find((x) => x.name === `Pulse402ActionProvider_${shortName}`);
  assert.ok(a, `action ${shortName} exists`);
  return a;
}
async function invoke(provider, shortName, args, wallet = noSignerWallet) {
  const a = action(provider, shortName, wallet);
  const parsed = a.schema.parse(args);
  return JSON.parse(await a.invoke(parsed));
}

test("getActions returns all 7 Pulse402 actions via AgentKit decorator metadata", async () => {
  const provider = pulse402ActionProvider();
  assert.ok(provider instanceof Pulse402ActionProvider);
  const actions = actionsOf(provider);
  assert.deepEqual(actions.map((a) => a.name).sort(), [...EXPECTED].sort());
  for (const a of actions) {
    assert.equal(typeof a.description, "string");
    assert.ok(a.description.length > 20);
    assert.equal(typeof a.schema.parse, "function");
  }
  assert.equal(provider.supportsNetwork({ protocolFamily: "evm", networkId: "base-mainnet" }), true);
  assert.equal(provider.supportsNetwork({ protocolFamily: "svm", networkId: "solana-mainnet" }), false);

  // Works when registered through AgentKit.from
  const kit = await AgentKit.from({
      walletProvider: new ViemWalletProvider(
        createWalletClient({ account: privateKeyToAccount(generatePrivateKey()), chain: base, transport: http("https://mainnet.base.org") }),
      ),
      actionProviders: [pulse402ActionProvider()],
    });
  const kitNames = kit.getActions().map((a) => a.name);
  for (const n of EXPECTED) assert.ok(kitNames.includes(n), `AgentKit exposes ${n}`);
});

test("Zod schemas validate inputs", () => {
  const provider = pulse402ActionProvider();
  const gate = action(provider, "pulse402_gatekeeper").schema;
  assert.equal(gate.safeParse({ mint: "PasS1111111111111111111111111111111111pump" }).success, true);
  assert.equal(gate.safeParse({ mint: "0xnotsolana" }).success, false);
  assert.equal(gate.safeParse({}).success, false);

  const ob = action(provider, "pulse402_prediction_orderbook").schema;
  assert.equal(ob.safeParse({ venue: "kalshi", market_id: "KXALIENS-27", window: "7d", limit: 500 }).success, true);
  assert.equal(ob.safeParse({ venue: "binance", market_id: "x" }).success, false);
  assert.equal(ob.safeParse({ venue: "kalshi", market_id: "x", window: "2h" }).success, false);
  assert.equal(ob.safeParse({ venue: "kalshi", market_id: "x", limit: 501 }).success, false);

  const sp = action(provider, "pulse402_prediction_spreads").schema;
  assert.equal(sp.safeParse({}).success, true);
  assert.equal(sp.safeParse({ min_confidence: 1.5 }).success, false);
  assert.equal(sp.safeParse({ limit: 0 }).success, false);

  assert.equal(action(provider, "pulse402_health").schema.safeParse({}).success, true);
});

test("invalid constructor options fail fast", () => {
  assert.throws(() => pulse402ActionProvider({ privateKey: "0x1234" }), /Invalid private key/);
  assert.throws(() => pulse402ActionProvider({ maxUsdPerCall: -1 }), /MAX_USD_PER_CALL/);
  assert.throws(() => pulse402ActionProvider({ baseUrl: "ftp://example.com" }), /http/);
});

test("pulse402_health works live and reports 6 paid endpoints", async () => {
  const out = await invoke(pulse402ActionProvider(), "pulse402_health", {});
  assert.equal(out.ok, true);
  assert.equal(out.data.status, "ok");
  assert.equal(Object.keys(out.data.endpoints).length, 6);
});

test("paid action without signer returns structured live 402 quote", async () => {
  const out = await invoke(pulse402ActionProvider(), "pulse402_pump_regime", {});
  assert.equal(out.status, "payment_required");
  assert.equal(out.dry_run, true);
  assert.equal(out.payment_required.price_usd, 0.01);
  assert.equal(out.payment_required.network, "eip155:8453");
  assert.match(out.payment_required.payTo, /^0x[0-9a-fA-F]{40}$/);
});

test("safety cap refuses a $1.00 mock charge before signing", async () => {
  const pk = generatePrivateKey();
  const provider = pulse402ActionProvider({ privateKey: pk, baseUrl: expensive.url });
  const before = expensive.state.signedPayloads.length;
  const out = await invoke(provider, "pulse402_pump_regime", {});
  assert.equal(out.status, "payment_refused_safety_cap");
  assert.equal(out.signed, false);
  assert.equal(out.payment_required.price_usd, 1);
  assert.equal(expensive.state.signedPayloads.length, before);
});

test("mock 402 -> 200 payment flow with explicit privateKey option", async () => {
  const pk = generatePrivateKey();
  const account = privateKeyToAccount(pk);
  const provider = pulse402ActionProvider({ privateKey: pk, baseUrl: cheap.url });
  const out = await invoke(provider, "pulse402_prediction_spreads", { limit: 2, category: "Elections" });
  assert.equal(out.ok, true, JSON.stringify(out));
  assert.equal(out.http_status, 200);
  assert.equal(out.paid, true);
  assert.equal(out.data.path, "/v1/prediction-markets/spreads");
  assert.deepEqual(out.data.query, { limit: "2", category: "Elections" });
  assert.equal(out.payment.payer.toLowerCase(), account.address.toLowerCase());
  const payload = cheap.state.signedPayloads.at(-1);
  assert.equal(payload.payload.authorization.value, "10000");
  assert.match(payload.payload.signature, /^0x[0-9a-fA-F]{130}$/);
});

test("mock 402 -> 200 payment flow using PULSE402_PRIVATE_KEY env", async () => {
  const pk = generatePrivateKey();
  process.env.PULSE402_PRIVATE_KEY = pk;
  try {
    const out = await invoke(pulse402ActionProvider({ baseUrl: cheap.url }), "pulse402_deployer_reputation", {
      wallet: "122eSrW3q186guAdTbXXzdqPYKE2fqBb1F97Hfkn5J8a",
    });
    assert.equal(out.ok, true, JSON.stringify(out));
    assert.equal(out.data.path, "/v1/deployer/122eSrW3q186guAdTbXXzdqPYKE2fqBb1F97Hfkn5J8a");
  } finally {
    delete process.env.PULSE402_PRIVATE_KEY;
  }
});

test("mock 402 -> 200 payment flow signed by an AgentKit ViemWalletProvider", async () => {
  const pk = generatePrivateKey();
  const account = privateKeyToAccount(pk);
  const wallet = new ViemWalletProvider(createWalletClient({ account, chain: base, transport: http("https://mainnet.base.org") }));
  const provider = pulse402ActionProvider({ baseUrl: cheap.url });
  const out = await invoke(
    provider,
    "pulse402_prediction_orderbook",
    { venue: "kalshi", market_id: "KXALIENS-27", window: "6h" },
    wallet,
  );
  assert.equal(out.ok, true, JSON.stringify(out));
  assert.equal(out.data.path, "/v1/prediction-markets/orderbook/kalshi/KXALIENS-27");
  assert.deepEqual(out.data.query, { window: "6h" });
  assert.equal(out.payment.payer.toLowerCase(), account.address.toLowerCase());

  // signerSource "privateKey" ignores the wallet provider -> dry-run quote
  const pkOnly = pulse402ActionProvider({ baseUrl: cheap.url, signerSource: "privateKey" });
  const dry = await invoke(pkOnly, "pulse402_pump_regime", {}, wallet);
  assert.equal(dry.status, "payment_required");
});

test("wallet-provider signing also respects the safety cap", async () => {
  const wallet = new ViemWalletProvider(createWalletClient({ account: privateKeyToAccount(generatePrivateKey()), chain: base, transport: http("https://mainnet.base.org") }));
  const before = expensive.state.signedPayloads.length;
  const out = await invoke(pulse402ActionProvider({ baseUrl: expensive.url }), "pulse402_pump_regime", {}, wallet);
  assert.equal(out.status, "payment_refused_safety_cap");
  assert.equal(expensive.state.signedPayloads.length, before);
});
