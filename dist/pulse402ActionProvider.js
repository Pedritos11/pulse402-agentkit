var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import "reflect-metadata";
import { z } from "zod";
import { ActionProvider, CreateAction, EvmWalletProvider, WalletProvider, } from "@coinbase/agentkit";
import { ENDPOINTS, callPaid, fetchHealth, normalizePrivateKey, resolveConfig, } from "./pulse402-client.js";
const SOLANA_ADDRESS = z
    .string()
    .regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, "Must be a base58 Solana address (32-44 characters)");
const EVM_ADDRESS = z
    .string()
    .regex(/^0x[a-fA-F0-9]{40}$/, "Must be an EVM address: 0x followed by 40 hex characters");
export const Pulse402HealthSchema = z.object({});
export const Pulse402PumpRegimeSchema = z.object({});
export const Pulse402GatekeeperSchema = z.object({
    mint: SOLANA_ADDRESS
        .describe("Solana mint address (base58) of the pump.fun token to check"),
});
export const Pulse402WalletSniperProfileSchema = z.object({
    address: SOLANA_ADDRESS
        .describe("Solana wallet address (base58) of an early buyer / sniper"),
});
export const Pulse402DeployerReputationSchema = z.object({
    wallet: SOLANA_ADDRESS
        .describe("Solana wallet address (base58) of a token creator / deployer"),
});
export const Pulse402PredictionSpreadsSchema = z.object({
    min_spread_bps: z.number().optional()
        .describe("Minimum net_executable_spread_bps after taker fees (default 0 returns all matched pairs)."),
    min_confidence: z.number().min(0).max(1).optional()
        .describe("Minimum match confidence 0-1 (default 0.65)."),
    category: z.string().optional()
        .describe("Optional category filter, case-insensitive substring (e.g. Elections, Sports, Politics, Crypto)."),
    limit: z.number().int().min(1).max(100).optional()
        .describe("Max pairs to return (default 25, max 100)."),
});
export const Pulse402PredictionOrderbookSchema = z.object({
    venue: z.enum(["polymarket", "kalshi"])
        .describe("Prediction market venue: polymarket or kalshi."),
    market_id: z.string().min(1)
        .describe("Polymarket market_id, slug, or YES outcome token id; or Kalshi market ticker (e.g. KXPRESPERSON-28-GNEWS)."),
    window: z.enum(["1h", "6h", "24h", "7d"]).optional()
        .describe("History window for stats and snapshots (default 24h)."),
    limit: z.number().int().min(1).max(500).optional()
        .describe("Max snapshots in the time series (default 100, max 500)."),
});
export const Pulse402PredictionHistorySchema = z.object({
    pair_id: z.string().min(1).max(200).optional()
        .describe("Optional exact cross-venue pair_id (e.g. poly:561289|kalshi:KXPRESPERSON-28-JMCE). Omit to get top active pairs."),
    window: z.enum(["1h", "6h", "24h", "7d", "14d"]).optional()
        .describe("History lookback window (default 24h)."),
    interval: z.enum(["raw", "5m", "15m", "1h"]).optional()
        .describe("Time-bucket aggregation interval (default raw)."),
    limit: z.number().int().min(1).max(1000).optional()
        .describe("Max data points per series (default 200, max 1000)."),
    category: z.string().max(64).optional()
        .describe("Optional category substring filter (e.g. Politics, Crypto, Economics)."),
    q: z.string().max(120).optional()
        .describe("Optional search query across question, title, or ticker."),
    min_confidence: z.number().min(0).max(1).optional()
        .describe("Minimum match confidence between 0 and 1 (default 0.65)."),
});
export const Pulse402PolymarketWalletSchema = z.object({
    address: EVM_ADDRESS
        .describe("Polymarket wallet (proxy wallet) address: 0x followed by 40 hex characters."),
});
export const Pulse402SmartWalletsSchema = z.object({
    limit: z.number().int().min(1).max(50).optional()
        .describe("Max wallets to return (default 20, max 50)."),
    sort: z.enum(["smart_score", "pnl", "win_rate", "volume", "portfolio_value"]).optional()
        .describe("Ranking field, descending (default smart_score)."),
    min_win_rate: z.number().min(0).max(100).optional()
        .describe("Minimum win_rate_pct, 0-100."),
    min_trades: z.number().int().min(0).optional()
        .describe("Minimum resolved closed positions (wins + losses)."),
    min_pnl: z.number().optional()
        .describe("Minimum leaderboard PnL in USD."),
    tier: z.enum(["WHALE_ELITE", "SHARP", "PROFITABLE", "MIXED", "LOSING", "INSUFFICIENT_DATA"]).optional()
        .describe("Optional tier filter."),
    category: z.string().max(64).optional()
        .describe("Optional primary_category filter (Politics, Crypto, Sports, Macro/Finance, Tech/AI, Geopolitics, Culture/Other)."),
});
export const Pulse402SmartFlowSchema = z.object({
    window: z.enum(["1h", "6h", "24h", "7d", "all"]).optional()
        .describe("Activity window (default all). 1h, 6h, 24h and 7d keep only markets with smart-wallet trades inside the window."),
    min_score: z.number().int().min(0).max(100).optional()
        .describe("Minimum wallet smart_score, 0-100 (default 50)."),
    min_tier: z.enum(["WHALE_ELITE", "SHARP", "PROFITABLE", "MIXED", "LOSING", "INSUFFICIENT_DATA"]).optional()
        .describe("Optional minimum wallet tier, inclusive."),
    min_wallets: z.number().int().min(1).max(50).optional()
        .describe("Minimum distinct smart wallets per market (default 1)."),
    category: z.string().max(64).optional()
        .describe("Optional market category filter (Politics, Crypto, Sports, Macro/Finance, Tech/AI, Geopolitics, Culture/Other)."),
    contrarian_only: z.boolean().optional()
        .describe("Only markets where smart wallets concentrate on an outcome the market prices at 0.45 or less."),
    sort: z.enum(["net_usd", "wallets", "consensus", "recent_usd"]).optional()
        .describe("Ranking (default net_usd)."),
    limit: z.number().int().min(1).max(50).optional()
        .describe("Max markets to return (default 20, max 50)."),
});
function isEvmSignerCapable(wp) {
    if (!wp || typeof wp !== "object")
        return false;
    if (wp instanceof EvmWalletProvider)
        return true;
    const w = wp;
    return typeof w.signTypedData === "function" && typeof w.getAddress === "function";
}
/** Adapt an AgentKit EVM wallet provider to the x402 ClientEvmSigner interface. */
export function signerFromWalletProvider(wp) {
    const address = wp.getAddress();
    return {
        address,
        signTypedData: (message) => wp.signTypedData(message),
    };
}
/**
 * Coinbase AgentKit action provider for Pulse402 (https://api.pulse402.com).
 *
 * Exposes 11 actions: pulse402_health (free) plus the 10 paid endpoints (x402 per call, or a Pulse402 API key).
 * AgentKit prefixes action names with the provider class name, e.g.
 * "Pulse402ActionProvider_pulse402_gatekeeper".
 */
export class Pulse402ActionProvider extends ActionProvider {
    options;
    constructor(options = {}) {
        super("pulse402", []);
        if (options.privateKey)
            normalizePrivateKey(options.privateKey);
        // Validate base URL / cap eagerly so misconfiguration fails fast.
        resolveConfig({
            baseUrl: options.baseUrl,
            maxUsdPerCall: options.maxUsdPerCall,
            privateKey: options.signerSource === "walletProvider" ? undefined : options.privateKey,
            apiKey: options.apiKey,
        });
        this.options = { signerSource: "auto", ...options };
    }
    /** Build the client config for one invocation, choosing the signer. */
    configFor(walletProvider) {
        const source = this.options.signerSource ?? "auto";
        const base = {
            baseUrl: this.options.baseUrl,
            maxUsdPerCall: this.options.maxUsdPerCall,
            timeoutMs: this.options.timeoutMs,
            apiKey: this.options.apiKey,
            userAgent: "pulse402-agentkit/0.4.0",
        };
        const envCfg = resolveConfig({
            ...base,
            privateKey: source === "walletProvider" ? undefined : this.options.privateKey,
        }, source === "walletProvider" ? { ...process.env, PULSE402_PRIVATE_KEY: undefined, X402_PRIVATE_KEY: undefined } : process.env);
        if (envCfg.privateKey)
            return envCfg;
        if (source !== "privateKey" && isEvmSignerCapable(walletProvider)) {
            return { ...envCfg, signer: signerFromWalletProvider(walletProvider) };
        }
        return envCfg;
    }
    async run(walletProvider, fn) {
        try {
            const cfg = this.configFor(walletProvider);
            const result = await fn(cfg);
            return JSON.stringify(result, null, 2);
        }
        catch (err) {
            return JSON.stringify({ ok: false, status: "client_error", error: String(err?.message ?? err) }, null, 2);
        }
    }
    async health(walletProvider, _args) {
        return this.run(walletProvider, (cfg) => fetchHealth(cfg));
    }
    async pumpRegime(walletProvider, _args) {
        return this.run(walletProvider, (cfg) => callPaid(cfg, "pump_regime"));
    }
    async gatekeeper(walletProvider, args) {
        return this.run(walletProvider, (cfg) => callPaid(cfg, "gatekeeper", { mint: args.mint }));
    }
    async walletSniperProfile(walletProvider, args) {
        return this.run(walletProvider, (cfg) => callPaid(cfg, "wallet_sniper_profile", { address: args.address }));
    }
    async deployerReputation(walletProvider, args) {
        return this.run(walletProvider, (cfg) => callPaid(cfg, "deployer_reputation", { wallet: args.wallet }));
    }
    async predictionSpreads(walletProvider, args) {
        return this.run(walletProvider, (cfg) => callPaid(cfg, "prediction_spreads", {}, {
            min_spread_bps: args.min_spread_bps,
            min_confidence: args.min_confidence,
            category: args.category,
            limit: args.limit,
        }));
    }
    async predictionOrderbook(walletProvider, args) {
        return this.run(walletProvider, (cfg) => callPaid(cfg, "prediction_orderbook", { venue: args.venue, marketId: args.market_id }, { window: args.window, limit: args.limit }));
    }
    async predictionHistory(walletProvider, args) {
        return this.run(walletProvider, (cfg) => callPaid(cfg, "prediction_history", {}, {
            pair_id: args.pair_id,
            window: args.window,
            interval: args.interval,
            limit: args.limit,
            category: args.category,
            q: args.q,
            min_confidence: args.min_confidence,
        }));
    }
    async polymarketWallet(walletProvider, args) {
        return this.run(walletProvider, (cfg) => callPaid(cfg, "polymarket_wallet", { address: args.address }));
    }
    async smartWallets(walletProvider, args) {
        return this.run(walletProvider, (cfg) => callPaid(cfg, "smart_wallets", {}, {
            limit: args.limit,
            sort: args.sort,
            min_win_rate: args.min_win_rate,
            min_trades: args.min_trades,
            min_pnl: args.min_pnl,
            tier: args.tier,
            category: args.category,
        }));
    }
    async smartFlow(walletProvider, args) {
        return this.run(walletProvider, (cfg) => callPaid(cfg, "smart_flow", {}, {
            window: args.window,
            min_score: args.min_score,
            min_tier: args.min_tier,
            min_wallets: args.min_wallets,
            category: args.category,
            contrarian_only: args.contrarian_only,
            sort: args.sort,
            limit: args.limit,
        }));
    }
    /**
     * Pulse402 payments are signed EIP-712 authorizations for USDC on Base, so any EVM
     * wallet provider can pay regardless of the network it is currently connected to.
     * Returns true for EVM networks (and when the network is unknown).
     */
    supportsNetwork(network) {
        if (!network || !network.protocolFamily)
            return true;
        return network.protocolFamily === "evm";
    }
}
__decorate([
    CreateAction({
        name: "pulse402_health",
        description: ENDPOINTS.health.description,
        schema: Pulse402HealthSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "health", null);
__decorate([
    CreateAction({
        name: "pulse402_pump_regime",
        description: ENDPOINTS.pump_regime.description,
        schema: Pulse402PumpRegimeSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "pumpRegime", null);
__decorate([
    CreateAction({
        name: "pulse402_gatekeeper",
        description: ENDPOINTS.gatekeeper.description,
        schema: Pulse402GatekeeperSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "gatekeeper", null);
__decorate([
    CreateAction({
        name: "pulse402_wallet_sniper_profile",
        description: ENDPOINTS.wallet_sniper_profile.description,
        schema: Pulse402WalletSniperProfileSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "walletSniperProfile", null);
__decorate([
    CreateAction({
        name: "pulse402_deployer_reputation",
        description: ENDPOINTS.deployer_reputation.description,
        schema: Pulse402DeployerReputationSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "deployerReputation", null);
__decorate([
    CreateAction({
        name: "pulse402_prediction_spreads",
        description: ENDPOINTS.prediction_spreads.description,
        schema: Pulse402PredictionSpreadsSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "predictionSpreads", null);
__decorate([
    CreateAction({
        name: "pulse402_prediction_orderbook",
        description: ENDPOINTS.prediction_orderbook.description,
        schema: Pulse402PredictionOrderbookSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "predictionOrderbook", null);
__decorate([
    CreateAction({
        name: "pulse402_prediction_history",
        description: ENDPOINTS.prediction_history.description,
        schema: Pulse402PredictionHistorySchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "predictionHistory", null);
__decorate([
    CreateAction({
        name: "pulse402_polymarket_wallet",
        description: ENDPOINTS.polymarket_wallet.description,
        schema: Pulse402PolymarketWalletSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "polymarketWallet", null);
__decorate([
    CreateAction({
        name: "pulse402_smart_wallets",
        description: ENDPOINTS.smart_wallets.description,
        schema: Pulse402SmartWalletsSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "smartWallets", null);
__decorate([
    CreateAction({
        name: "pulse402_smart_flow",
        description: ENDPOINTS.smart_flow.description,
        schema: Pulse402SmartFlowSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "smartFlow", null);
/** Factory matching the AgentKit convention, e.g. pulse402ActionProvider({ maxUsdPerCall: 0.05 }). */
export function pulse402ActionProvider(options = {}) {
    return new Pulse402ActionProvider(options);
}
export { ENDPOINTS as PULSE402_ENDPOINTS } from "./pulse402-client.js";
