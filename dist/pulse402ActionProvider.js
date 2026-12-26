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
export const Pulse402HealthSchema = z.object({});
export const Pulse402PumpRegimeSchema = z.object({});
export const Pulse402GatekeeperSchema = z.object({
    mint: SOLANA_ADDRESS.describe("Solana mint address (base58) of the pump.fun token to check"),
});
export const Pulse402WalletSniperProfileSchema = z.object({
    address: SOLANA_ADDRESS.describe("Solana wallet address (base58) of an early buyer / sniper"),
});
export const Pulse402DeployerReputationSchema = z.object({
    wallet: SOLANA_ADDRESS.describe("Solana wallet address (base58) of a token creator / deployer"),
});
export const Pulse402PredictionSpreadsSchema = z.object({
    min_spread_bps: z
        .number()
        .optional()
        .describe("Minimum net_executable_spread_bps. Default 0 returns all pairs, including negative net edges."),
    min_confidence: z.number().min(0).max(1).optional().describe("Minimum match confidence (default 0.65)."),
    category: z.string().optional().describe("Category filter, case-insensitive substring (e.g. Elections, Sports)."),
    limit: z.number().int().min(1).max(100).optional().describe("Max pairs to return (default 25, max 100)."),
});
export const Pulse402PredictionOrderbookSchema = z.object({
    venue: z.enum(["polymarket", "kalshi"]).describe("Prediction market venue"),
    market_id: z
        .string()
        .min(1)
        .describe("Polymarket market_id, slug or YES outcome token id; or Kalshi market ticker (e.g. KXPRESPERSON-28-GNEWS)"),
    window: z.enum(["1h", "6h", "24h", "7d"]).optional().describe("History window (default 24h)."),
    limit: z.number().int().min(1).max(500).optional().describe("Max snapshots in the history (default 100, max 500)."),
});
function priceTag(key) {
    const p = ENDPOINTS[key].priceUsd;
    return p === 0 ? "Free." : `Costs $${p} USDC per call, paid automatically via x402 on Base (eip155:8453).`;
}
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
 * Exposes 7 actions: pulse402_health (free) plus the 6 paid x402 endpoints.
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
            userAgent: "pulse402-agentkit/0.1.0",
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
        description: `${ENDPOINTS.health.description} Free.`,
        schema: Pulse402HealthSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "health", null);
__decorate([
    CreateAction({
        name: "pulse402_pump_regime",
        description: `${ENDPOINTS.pump_regime.description} ${priceTag("pump_regime")}`,
        schema: Pulse402PumpRegimeSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "pumpRegime", null);
__decorate([
    CreateAction({
        name: "pulse402_gatekeeper",
        description: `${ENDPOINTS.gatekeeper.description} ${priceTag("gatekeeper")}`,
        schema: Pulse402GatekeeperSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "gatekeeper", null);
__decorate([
    CreateAction({
        name: "pulse402_wallet_sniper_profile",
        description: `${ENDPOINTS.wallet_sniper_profile.description} ${priceTag("wallet_sniper_profile")}`,
        schema: Pulse402WalletSniperProfileSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "walletSniperProfile", null);
__decorate([
    CreateAction({
        name: "pulse402_deployer_reputation",
        description: `${ENDPOINTS.deployer_reputation.description} ${priceTag("deployer_reputation")}`,
        schema: Pulse402DeployerReputationSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "deployerReputation", null);
__decorate([
    CreateAction({
        name: "pulse402_prediction_spreads",
        description: `${ENDPOINTS.prediction_spreads.description} ${priceTag("prediction_spreads")}`,
        schema: Pulse402PredictionSpreadsSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "predictionSpreads", null);
__decorate([
    CreateAction({
        name: "pulse402_prediction_orderbook",
        description: `${ENDPOINTS.prediction_orderbook.description} ${priceTag("prediction_orderbook")}`,
        schema: Pulse402PredictionOrderbookSchema,
    }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [WalletProvider, void 0]),
    __metadata("design:returntype", Promise)
], Pulse402ActionProvider.prototype, "predictionOrderbook", null);
/** Factory matching the AgentKit convention, e.g. pulse402ActionProvider({ maxUsdPerCall: 0.05 }). */
export function pulse402ActionProvider(options = {}) {
    return new Pulse402ActionProvider(options);
}
export { ENDPOINTS as PULSE402_ENDPOINTS } from "./pulse402-client.js";
