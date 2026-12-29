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
  "pulse402_prediction_history",
  "pulse402_polymarket_wallet",
  "pulse402_smart_wallets",
  "pulse402_smart_flow",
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

test("getActions returns all 11 Pulse402 actions via AgentKit decorator metadata", async () => {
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

test("pulse402_health works live and reports 10 paid endpoints", async () => {
  const out = await invoke(pulse402ActionProvider(), "pulse402_health", {});
  assert.equal(out.ok, true);
  assert.equal(out.data.status, "ok");
  assert.equal(Object.keys(out.data.endpoints).length, 10);
  assert.equal(out.data.endpoints["GET /v1/prediction-markets/smart-flow"], "$0.03 USDC");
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

test("new v0.2.0 action schemas match the live parameter names, enums and limits", () => {
  const provider = pulse402ActionProvider();
  const hist = action(provider, "pulse402_prediction_history").schema;
  assert.deepEqual(Object.keys(hist.shape), ["pair_id", "window", "interval", "limit", "category", "q", "min_confidence"]);
  assert.equal(hist.safeParse({}).success, true);
  assert.equal(hist.safeParse({ pair_id: "poly:561289|kalshi:KXPRESPERSON-28-JMCE", window: "14d", interval: "15m", limit: 1000, category: "Politics", q: "x", min_confidence: 0.65 }).success, true);
  assert.equal(hist.safeParse({ window: "30d" }).success, false);
  assert.equal(hist.safeParse({ interval: "1d" }).success, false);
  assert.equal(hist.safeParse({ limit: 1001 }).success, false);
  assert.equal(hist.safeParse({ pair_id: "" }).success, false);
  assert.equal(hist.safeParse({ min_confidence: 1.2 }).success, false);

  const sw = action(provider, "pulse402_smart_wallets").schema;
  assert.deepEqual(Object.keys(sw.shape), ["limit", "sort", "min_win_rate", "min_trades", "min_pnl", "tier", "category"]);
  assert.equal(sw.safeParse({}).success, true);
  assert.equal(sw.safeParse({ limit: 50, sort: "portfolio_value", min_win_rate: 100, min_trades: 0, min_pnl: -500, tier: "INSUFFICIENT_DATA", category: "Crypto" }).success, true);
  assert.equal(sw.safeParse({ limit: 51 }).success, false);
  assert.equal(sw.safeParse({ sort: "roi" }).success, false);
  assert.equal(sw.safeParse({ tier: "WHALE" }).success, false);
  assert.equal(sw.safeParse({ min_win_rate: 101 }).success, false);
  assert.equal(sw.safeParse({ min_trades: -1 }).success, false);

  const pw = action(provider, "pulse402_polymarket_wallet").schema;
  assert.deepEqual(Object.keys(pw.shape), ["address"]);
  assert.equal(pw.safeParse({ address: "0x0f6f76ced62a911bccef92f50faaff143854d977" }).success, true);
  assert.equal(pw.safeParse({ address: "0x0F6F76CED62A911BCCEF92F50FAAFF143854D977" }).success, true);
  assert.equal(pw.safeParse({ address: "122eSrW3q186guAdTbXXzdqPYKE2fqBb1F97Hfkn5J8a" }).success, false);
  assert.equal(pw.safeParse({ address: "0x1234" }).success, false);
  assert.equal(pw.safeParse({}).success, false);
});

test("action descriptions match the live remote MCP tool descriptions", async (t) => {
  let live;
  try {
    const res = await fetch("https://api.pulse402.com/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
    });
    const text = await res.text();
    const jsonText = text.trimStart().startsWith("{") ? text : text.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5)).join("");
    live = JSON.parse(jsonText).result.tools;
  } catch (err) {
    t.skip("live remote MCP not reachable: " + (err?.message ?? err));
    return;
  }
  const actions = actionsOf(pulse402ActionProvider());
  assert.deepEqual(actions.map((a) => a.name.replace("Pulse402ActionProvider_", "")).sort(), live.map((x) => x.name).sort());
  for (const lt of live) {
    const a = actions.find((x) => x.name === "Pulse402ActionProvider_" + lt.name);
    assert.equal(a.description, lt.description, lt.name + " description");
    const liveProps = Object.keys(lt.inputSchema.properties ?? {});
    assert.deepEqual(Object.keys(a.schema.shape), liveProps, lt.name + " parameter names");
  }
});

test("new v0.2.0 actions without signer return live 402 quotes with the live prices", async () => {
  const provider = pulse402ActionProvider();
  const hist = await invoke(provider, "pulse402_prediction_history", { window: "24h", interval: "5m", limit: 3 });
  assert.equal(hist.status, "payment_required");
  assert.equal(hist.endpoint, "GET /v1/prediction-markets/history");
  assert.equal(hist.payment_required.price_usd, 0.025);
  assert.equal(hist.payment_required.amount_atomic, "25000");
  assert.match(hist.url, /\/v1\/prediction-markets\/history\?window=24h&interval=5m&limit=3$/);

  const sw = await invoke(provider, "pulse402_smart_wallets", { limit: 3, tier: "WHALE_ELITE" });
  assert.equal(sw.status, "payment_required");
  assert.equal(sw.endpoint, "GET /v1/prediction-markets/smart-wallets");
  assert.equal(sw.payment_required.price_usd, 0.025);
  assert.match(sw.url, /\/v1\/prediction-markets\/smart-wallets\?limit=3&tier=WHALE_ELITE$/);

  const pw = await invoke(provider, "pulse402_polymarket_wallet", { address: "0x0f6f76ced62a911bccef92f50faaff143854d977" });
  assert.equal(pw.status, "payment_required");
  assert.equal(pw.endpoint, "GET /v1/prediction-markets/wallet/{address}");
  assert.equal(pw.payment_required.price_usd, 0.03);
  assert.equal(pw.payment_required.amount_atomic, "30000");
  assert.match(pw.url, /\/v1\/prediction-markets\/wallet\/0x0f6f76ced62a911bccef92f50faaff143854d977$/);
});

test("new v0.2.0 actions pay and deliver 200 against the mock (private key and AgentKit wallet)", async () => {
  const pk = generatePrivateKey();
  const provider = pulse402ActionProvider({ privateKey: pk, baseUrl: cheap.url });
  const hist = await invoke(provider, "pulse402_prediction_history", { pair_id: "poly:561289|kalshi:KXPRESPERSON-28-JMCE", window: "7d", interval: "1h", limit: 50, category: "Politics", q: "president", min_confidence: 0.7 });
  assert.equal(hist.ok, true, JSON.stringify(hist));
  assert.equal(hist.data.path, "/v1/prediction-markets/history");
  assert.deepEqual(hist.data.query, { pair_id: "poly:561289|kalshi:KXPRESPERSON-28-JMCE", window: "7d", interval: "1h", limit: "50", category: "Politics", q: "president", min_confidence: "0.7" });

  const sw = await invoke(provider, "pulse402_smart_wallets", { limit: 10, sort: "win_rate", min_win_rate: 60, min_trades: 20, min_pnl: 1000, tier: "SHARP", category: "Sports" });
  assert.equal(sw.ok, true, JSON.stringify(sw));
  assert.equal(sw.data.path, "/v1/prediction-markets/smart-wallets");
  assert.deepEqual(sw.data.query, { limit: "10", sort: "win_rate", min_win_rate: "60", min_trades: "20", min_pnl: "1000", tier: "SHARP", category: "Sports" });

  const account = privateKeyToAccount(pk);
  const wallet = new ViemWalletProvider(createWalletClient({ account, chain: base, transport: http("https://mainnet.base.org") }));
  const pw = await invoke(pulse402ActionProvider({ baseUrl: cheap.url }), "pulse402_polymarket_wallet", { address: "0x0f6f76ced62a911bccef92f50faaff143854d977" }, wallet);
  assert.equal(pw.ok, true, JSON.stringify(pw));
  assert.equal(pw.paid, true);
  assert.equal(pw.data.path, "/v1/prediction-markets/wallet/0x0f6f76ced62a911bccef92f50faaff143854d977");
  assert.equal(pw.payment.payer.toLowerCase(), account.address.toLowerCase());
});

test("new v0.2.0 actions respect the safety cap", async () => {
  const before = expensive.state.signedPayloads.length;
  const provider = pulse402ActionProvider({ privateKey: generatePrivateKey(), baseUrl: expensive.url });
  for (const [name, args] of [
    ["pulse402_prediction_history", {}],
    ["pulse402_smart_wallets", {}],
    ["pulse402_polymarket_wallet", { address: "0x0f6f76ced62a911bccef92f50faaff143854d977" }],
  ]) {
    const out = await invoke(provider, name, args);
    assert.equal(out.status, "payment_refused_safety_cap", name);
    assert.equal(out.signed, false, name);
  }
  assert.equal(expensive.state.signedPayloads.length, before);
});

test("package version is 0.4.1 and smart_flow is exported", async () => {
  const client = await import("../dist/pulse402-client.js");
  assert.equal(client.VERSION, "0.4.1");
  assert.equal(Object.keys(client.ENDPOINTS).length, 11);
  assert.equal(client.ENDPOINTS.smart_flow.path, "/v1/prediction-markets/smart-flow");
  assert.equal(client.ENDPOINTS.smart_flow.priceUsd, 0.03);
  const idx = await import("../dist/index.js");
  assert.equal(typeof idx.Pulse402SmartFlowSchema.safeParse, "function");
  assert.equal(idx.PULSE402_ENDPOINTS.smart_flow.tool, "pulse402_smart_flow");
});

test("new v0.3.0 pulse402_smart_flow action schema matches the live parameter names, enums and limits", () => {
  const provider = pulse402ActionProvider();
  const sf = action(provider, "pulse402_smart_flow").schema;
  assert.deepEqual(Object.keys(sf.shape), ["window", "min_score", "min_tier", "min_wallets", "category", "contrarian_only", "sort", "limit"]);
  assert.equal(sf.safeParse({}).success, true);
  assert.equal(sf.safeParse({ window: "all", min_score: 0, min_tier: "INSUFFICIENT_DATA", min_wallets: 1, category: "Crypto", contrarian_only: false, sort: "net_usd", limit: 50 }).success, true);
  assert.equal(sf.safeParse({ window: "7d", min_score: 100, min_tier: "WHALE_ELITE", min_wallets: 50, contrarian_only: true, sort: "recent_usd", limit: 1 }).success, true);
  assert.equal(sf.safeParse({ window: "30d" }).success, false);
  assert.equal(sf.safeParse({ window: "14d" }).success, false);
  assert.equal(sf.safeParse({ sort: "pnl" }).success, false);
  assert.equal(sf.safeParse({ min_tier: "WHALE" }).success, false);
  assert.equal(sf.safeParse({ min_score: 101 }).success, false);
  assert.equal(sf.safeParse({ min_score: -1 }).success, false);
  assert.equal(sf.safeParse({ min_score: 50.5 }).success, false);
  assert.equal(sf.safeParse({ min_wallets: 0 }).success, false);
  assert.equal(sf.safeParse({ min_wallets: 51 }).success, false);
  assert.equal(sf.safeParse({ limit: 51 }).success, false);
  assert.equal(sf.safeParse({ limit: 0 }).success, false);
  assert.equal(sf.safeParse({ contrarian_only: "true" }).success, false);
  assert.equal(sf.safeParse({ category: "x".repeat(65) }).success, false);
});

test("new v0.3.0 pulse402_smart_flow without signer returns a live 402 quote at $0.03 with serialized params", async () => {
  const provider = pulse402ActionProvider();
  const sf = await invoke(provider, "pulse402_smart_flow", { window: "24h", min_score: 60, min_tier: "SHARP", min_wallets: 2, category: "Sports", contrarian_only: true, sort: "consensus", limit: 5 });
  assert.equal(sf.status, "payment_required");
  assert.equal(sf.dry_run, true);
  assert.equal(sf.endpoint, "GET /v1/prediction-markets/smart-flow");
  assert.equal(sf.payment_required.price_usd, 0.03);
  assert.equal(sf.payment_required.amount_atomic, "30000");
  assert.equal(sf.payment_required.network, "eip155:8453");
  assert.match(sf.url, /\/v1\/prediction-markets\/smart-flow\?window=24h&min_score=60&min_tier=SHARP&min_wallets=2&category=Sports&contrarian_only=true&sort=consensus&limit=5$/);

  const plain = await invoke(provider, "pulse402_smart_flow", {});
  assert.equal(plain.status, "payment_required");
  assert.match(plain.url, /\/v1\/prediction-markets\/smart-flow$/);
});

test("new v0.3.0 pulse402_smart_flow pays and delivers 200 against the mock (private key and AgentKit wallet)", async () => {
  const pk = generatePrivateKey();
  const provider = pulse402ActionProvider({ privateKey: pk, baseUrl: cheap.url });
  const sf = await invoke(provider, "pulse402_smart_flow", { window: "7d", min_score: 70, min_tier: "WHALE_ELITE", min_wallets: 3, category: "Politics", contrarian_only: false, sort: "recent_usd", limit: 10 });
  assert.equal(sf.ok, true, JSON.stringify(sf));
  assert.equal(sf.http_status, 200);
  assert.equal(sf.paid, true);
  assert.equal(sf.data.path, "/v1/prediction-markets/smart-flow");
  assert.deepEqual(sf.data.query, { window: "7d", min_score: "70", min_tier: "WHALE_ELITE", min_wallets: "3", category: "Politics", contrarian_only: "false", sort: "recent_usd", limit: "10" });

  const account = privateKeyToAccount(pk);
  const wallet = new ViemWalletProvider(createWalletClient({ account, chain: base, transport: http("https://mainnet.base.org") }));
  const viaWallet = await invoke(pulse402ActionProvider({ baseUrl: cheap.url }), "pulse402_smart_flow", { min_wallets: 2, contrarian_only: true }, wallet);
  assert.equal(viaWallet.ok, true, JSON.stringify(viaWallet));
  assert.equal(viaWallet.paid, true);
  assert.equal(viaWallet.data.path, "/v1/prediction-markets/smart-flow");
  assert.deepEqual(viaWallet.data.query, { min_wallets: "2", contrarian_only: "true" });
  assert.equal(viaWallet.payment.payer.toLowerCase(), account.address.toLowerCase());
});

test("new v0.3.0 pulse402_smart_flow respects the safety cap", async () => {
  const before = expensive.state.signedPayloads.length;
  const provider = pulse402ActionProvider({ privateKey: generatePrivateKey(), baseUrl: expensive.url });
  const out = await invoke(provider, "pulse402_smart_flow", {});
  assert.equal(out.status, "payment_refused_safety_cap");
  assert.equal(out.signed, false);
  assert.equal(expensive.state.signedPayloads.length, before);
});

// --- v0.4.0: optional API key ---
import { startKeyMock } from "./mock-apikey-server.js";

function actionByName(provider, wp, suffix) {
  return provider.getActions(wp).find((a) => a.name.endsWith(suffix));
}

test("v0.4.0 apiKey option / PULSE402_API_KEY is sent as X-API-Key (Pro key returns data without paying)", async () => {
  const mock = await startKeyMock();
  try {
    const p1 = pulse402ActionProvider({ baseUrl: mock.url, apiKey: "p402_test_pro" });
    const out = JSON.parse(await actionByName(p1, noSignerWallet, "pulse402_prediction_spreads").invoke({}));
    assert.equal(out.http_status, 200);
    assert.equal(out.paid, false);
    process.env.PULSE402_API_KEY = "p402_test_pro";
    const p2 = pulse402ActionProvider({ baseUrl: mock.url });
    const out2 = JSON.parse(await actionByName(p2, noSignerWallet, "pulse402_pump_regime").invoke({}));
    delete process.env.PULSE402_API_KEY;
    assert.equal(out2.http_status, 200);
    assert.ok(mock.state.requests.every((r) => r.key === "p402_test_pro" && r.signed === false));
  } finally {
    delete process.env.PULSE402_API_KEY;
    await mock.close();
  }
});

test("v0.4.0 free API key: pump.fun action returns data, used-up prediction pool falls back to x402 quote", async () => {
  const mock = await startKeyMock();
  try {
    const p = pulse402ActionProvider({ baseUrl: mock.url, apiKey: "p402_test_free" });
    const a = JSON.parse(await actionByName(p, noSignerWallet, "pulse402_pump_regime").invoke({}));
    assert.equal(a.http_status, 200);
    const b = JSON.parse(await actionByName(p, noSignerWallet, "pulse402_smart_flow").invoke({}));
    assert.equal(b.status, "payment_required");
  } finally {
    await mock.close();
  }
});

test("v0.4.0 without API key no X-API-Key header is sent", async () => {
  const mock = await startKeyMock();
  try {
    const p = pulse402ActionProvider({ baseUrl: mock.url });
    const a = JSON.parse(await actionByName(p, noSignerWallet, "pulse402_pump_regime").invoke({}));
    assert.equal(a.status, "payment_required");
    assert.ok(mock.state.requests.every((r) => r.key === null));
  } finally {
    await mock.close();
  }
});
