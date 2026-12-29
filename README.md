# pulse402-agentkit

[![npm](https://img.shields.io/npm/v/pulse402-agentkit.svg)](https://www.npmjs.com/package/pulse402-agentkit)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

Coinbase **AgentKit** action provider for **[Pulse402](https://api.pulse402.com)**. It lets autonomous agents on Base/EVM buy Solana pump.fun risk signals and Polymarket/Kalshi prediction-market data (spreads, order books, spread history, wallet win rates, smart wallets and whale consensus / smart-money flow) one call at a time, paying in USDC over [x402](https://www.x402.org/), or using a Pulse402 API key (`apiKey` option or `PULSE402_API_KEY`, sent as the `X-API-Key` header). A free API key covers the 4 pump.fun endpoints (10,000 calls/month, 30 calls/min) and, from a separate pool, the 6 prediction-market endpoints (1,000 calls/month, 10 calls/min). A Pro API key ($49/month, no monthly call cap, 300 calls/min) covers all paid endpoints, including prediction markets. When a free pool is used up, calls fall back to x402. x402 pay-per-call is the default when no API key is set.

## Actions

Version 0.4.1 exposes 11 actions: the free `pulse402_health` check and all 10 paid Pulse402 endpoints.

AgentKit prefixes action names with the provider class name.

| Action | Endpoint | Price |
| --- | --- | --- |
| `Pulse402ActionProvider_pulse402_health` | `GET /health` | Free |
| `Pulse402ActionProvider_pulse402_pump_regime` | `GET /v1/pump-regime` | $0.01 USDC |
| `Pulse402ActionProvider_pulse402_gatekeeper` | `GET /v1/gatekeeper/{mint}` | $0.02 USDC |
| `Pulse402ActionProvider_pulse402_wallet_sniper_profile` | `GET /v1/wallet/{address}/sniper-profile` | $0.02 USDC |
| `Pulse402ActionProvider_pulse402_deployer_reputation` | `GET /v1/deployer/{wallet}` | $0.005 USDC |
| `Pulse402ActionProvider_pulse402_prediction_spreads` | `GET /v1/prediction-markets/spreads` | $0.02 USDC |
| `Pulse402ActionProvider_pulse402_prediction_orderbook` | `GET /v1/prediction-markets/orderbook/{venue}/{marketId}` | $0.01 USDC |
| `Pulse402ActionProvider_pulse402_prediction_history` | `GET /v1/prediction-markets/history` | $0.025 USDC |
| `Pulse402ActionProvider_pulse402_polymarket_wallet` | `GET /v1/prediction-markets/wallet/{address}` | $0.03 USDC |
| `Pulse402ActionProvider_pulse402_smart_wallets` | `GET /v1/prediction-markets/smart-wallets` | $0.025 USDC |
| `Pulse402ActionProvider_pulse402_smart_flow` | `GET /v1/prediction-markets/smart-flow` | $0.03 USDC |

Every action returns a JSON string. A successful paid call looks like `{ "ok": true, "http_status": 200, "paid": true, "payment": { "payer", "amount_usd", "transaction", ... }, "data": { ... } }`.

## Free sample dataset

1,000 pump.fun launches with point-in-time deployer history, early-buyer features and a graduation label, free on Hugging Face: [Pedritos11/pulse402-pumpfun-sample](https://huggingface.co/datasets/Pedritos11/pulse402-pumpfun-sample)

## Install

```bash
npm install pulse402-agentkit @coinbase/agentkit
```

Requires Node.js 20+ and `@coinbase/agentkit` ^0.10.4 (peer dependency). The package is ESM with TypeScript declarations.

## How payment works

Before signing, the provider reads the HTTP 402 challenge and checks that it asks for `exact` USDC on Base (`eip155:8453`). It then compares the atomic amount with `maxUsdPerCall` (default `$0.05`, or `PULSE402_MAX_USD_PER_CALL`). If the amount is higher, it returns `status: "payment_refused_safety_cap"` and signs nothing.

The signer is chosen in this order (`signerSource: "auto"`, the default):

1. The `privateKey` option passed to `pulse402ActionProvider({ privateKey })`.
2. The `PULSE402_PRIVATE_KEY` environment variable, then `X402_PRIVATE_KEY`.
3. The AgentKit wallet provider running the action, if it is an EVM wallet provider (`CdpEvmWalletProvider`, `ViemWalletProvider`, and other `EvmWalletProvider` subclasses). The provider signs the EIP-712 USDC authorization through the wallet's `signTypedData`, so the AgentKit wallet pays directly. The wallet needs USDC on Base. It does not need ETH, because the x402 facilitator settles the payment.

If no signer is available (for example a Solana wallet provider and no key), paid actions return a structured live quote (`status: "payment_required"`, `dry_run: true`) with the price, network and `payTo`, and nothing is signed.

Options:

| Option | Default | Description |
| --- | --- | --- |
| `privateKey` | env `PULSE402_PRIVATE_KEY` / `X402_PRIVATE_KEY` | Dedicated Base payment key. Takes precedence over the AgentKit wallet. |
| `baseUrl` | env `PULSE402_BASE_URL` or `https://api.pulse402.com` | API base URL. |
| `maxUsdPerCall` | env `PULSE402_MAX_USD_PER_CALL` or `0.05` | Per-call spending cap in USD. |
| `signerSource` | `"auto"` | `"privateKey"` never uses the AgentKit wallet. `"walletProvider"` never uses a private key. |
| `timeoutMs` | `30000` | HTTP timeout. |
| `apiKey` | env `PULSE402_API_KEY` | Optional Pulse402 API key, sent as `X-API-Key`. A free key covers the 4 pump.fun actions and the 6 prediction-market actions, with separate quotas; a Pro key covers all paid actions. If the key does not cover a call, the action falls back to x402 as usual. |

## Quickstart: AgentKit + LangChain

```bash
npm install pulse402-agentkit @coinbase/agentkit @coinbase/agentkit-langchain @langchain/openai @langchain/langgraph
```

```ts
import { AgentKit, CdpEvmWalletProvider } from "@coinbase/agentkit";
import { getLangChainTools } from "@coinbase/agentkit-langchain";
import { ChatOpenAI } from "@langchain/openai";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { pulse402ActionProvider } from "pulse402-agentkit";

// The CDP EVM wallet pays for Pulse402 calls in USDC on Base.
const walletProvider = await CdpEvmWalletProvider.configureWithWallet({
  apiKeyId: process.env.CDP_API_KEY_ID!,
  apiKeySecret: process.env.CDP_API_KEY_SECRET!,
  walletSecret: process.env.CDP_WALLET_SECRET!,
  networkId: "base-mainnet",
});

const agentKit = await AgentKit.from({
  walletProvider,
  actionProviders: [
    pulse402ActionProvider({ maxUsdPerCall: 0.05 }),
  ],
});

const tools = await getLangChainTools(agentKit);
const agent = createReactAgent({ llm: new ChatOpenAI({ model: "gpt-4o-mini" }), tools });

const result = await agent.invoke({
  messages: [{ role: "user", content: "What is the current pump.fun market regime?" }],
});
console.log(result.messages.at(-1)?.content);
```

To use a Pulse402 API key instead of paying per call, set `PULSE402_API_KEY` or pass `pulse402ActionProvider({ apiKey: process.env.PULSE402_API_KEY })`.

To pay from a separate dedicated wallet instead of the agent wallet, set `PULSE402_PRIVATE_KEY` or pass `pulse402ActionProvider({ privateKey: process.env.PULSE402_PRIVATE_KEY })`.

### ViemWalletProvider

```ts
import { createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { base } from "viem/chains";
import { AgentKit, ViemWalletProvider } from "@coinbase/agentkit";
import { pulse402ActionProvider } from "pulse402-agentkit";

const account = privateKeyToAccount(process.env.PRIVATE_KEY as `0x${string}`);
const walletProvider = new ViemWalletProvider(
  createWalletClient({ account, chain: base, transport: http() }),
);

const agentKit = await AgentKit.from({
  walletProvider,
  actionProviders: [pulse402ActionProvider()],
});
```

## Quickstart: AgentKit + OpenAI Agents SDK

```bash
npm install pulse402-agentkit @coinbase/agentkit @openai/agents zod@3
```

```ts
import { Agent, run, tool } from "@openai/agents";
import { AgentKit, CdpEvmWalletProvider } from "@coinbase/agentkit";
import { pulse402ActionProvider } from "pulse402-agentkit";

const walletProvider = await CdpEvmWalletProvider.configureWithWallet({
  apiKeyId: process.env.CDP_API_KEY_ID!,
  apiKeySecret: process.env.CDP_API_KEY_SECRET!,
  walletSecret: process.env.CDP_WALLET_SECRET!,
  networkId: "base-mainnet",
});

const agentKit = await AgentKit.from({
  walletProvider,
  actionProviders: [pulse402ActionProvider({ maxUsdPerCall: 0.05 })],
});

const tools = agentKit.getActions().map((action) =>
  tool({
    name: action.name,
    description: action.description,
    parameters: action.schema as any,
    execute: async (args: unknown) => action.invoke(args),
  }),
);

const agent = new Agent({
  name: "Pulse402 analyst",
  instructions: "Use Pulse402 tools to assess pump.fun tokens, wallets, deployers and prediction-market spreads.",
  tools,
});

const result = await run(agent, "Check the deployer reputation of 122eSrW3q186guAdTbXXzdqPYKE2fqBb1F97Hfkn5J8a");
console.log(result.finalOutput);
```

## Quick example: Polymarket smart wallets and wallet win rate

```ts
import { pulse402ActionProvider } from "pulse402-agentkit";

// Pays automatically from PULSE402_PRIVATE_KEY (or the AgentKit EVM wallet) when the action runs.
const provider = pulse402ActionProvider({ maxUsdPerCall: 0.05 });
const actions = provider.getActions(walletProvider);

const smartWallets = actions.find((a) => a.name.endsWith("pulse402_smart_wallets"))!;
console.log(await smartWallets.invoke({ limit: 5, tier: "WHALE_ELITE", sort: "smart_score" }));

const walletProfile = actions.find((a) => a.name.endsWith("pulse402_polymarket_wallet"))!;
console.log(await walletProfile.invoke({ address: "0x0f6f76ced62a911bccef92f50faaff143854d977" }));

const history = actions.find((a) => a.name.endsWith("pulse402_prediction_history"))!;
console.log(await history.invoke({ window: "24h", interval: "5m", limit: 50 }));

const smartFlow = actions.find((a) => a.name.endsWith("pulse402_smart_flow"))!;
console.log(await smartFlow.invoke({ window: "24h", min_wallets: 2, sort: "consensus", limit: 10 }));
```

## Direct usage (without an LLM)

```ts
import { pulse402ActionProvider } from "pulse402-agentkit";

const provider = pulse402ActionProvider({ privateKey: process.env.PULSE402_PRIVATE_KEY });
const gatekeeper = provider.getActions(walletProvider).find((a) => a.name.endsWith("pulse402_gatekeeper"))!;
console.log(await gatekeeper.invoke({ mint: "..." }));
```

## Development

```bash
npm install
npm run build   # compiles TypeScript to dist/ with .d.ts declarations
npm test        # builds, then runs node:test; paid flows use a local mock x402 server and throwaway keys
```

## License

MIT
