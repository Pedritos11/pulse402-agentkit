import "reflect-metadata";
import { z } from "zod";
import { ActionProvider, EvmWalletProvider, WalletProvider, type Network } from "@coinbase/agentkit";
import { type Pulse402Signer } from "./pulse402-client.js";
export declare const Pulse402HealthSchema: z.ZodObject<{}, "strip", z.ZodTypeAny, {}, {}>;
export declare const Pulse402PumpRegimeSchema: z.ZodObject<{}, "strip", z.ZodTypeAny, {}, {}>;
export declare const Pulse402GatekeeperSchema: z.ZodObject<{
    mint: z.ZodString;
}, "strip", z.ZodTypeAny, {
    mint: string;
}, {
    mint: string;
}>;
export declare const Pulse402WalletSniperProfileSchema: z.ZodObject<{
    address: z.ZodString;
}, "strip", z.ZodTypeAny, {
    address: string;
}, {
    address: string;
}>;
export declare const Pulse402DeployerReputationSchema: z.ZodObject<{
    wallet: z.ZodString;
}, "strip", z.ZodTypeAny, {
    wallet: string;
}, {
    wallet: string;
}>;
export declare const Pulse402PredictionSpreadsSchema: z.ZodObject<{
    min_spread_bps: z.ZodOptional<z.ZodNumber>;
    min_confidence: z.ZodOptional<z.ZodNumber>;
    category: z.ZodOptional<z.ZodString>;
    limit: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    min_spread_bps?: number | undefined;
    min_confidence?: number | undefined;
    category?: string | undefined;
    limit?: number | undefined;
}, {
    min_spread_bps?: number | undefined;
    min_confidence?: number | undefined;
    category?: string | undefined;
    limit?: number | undefined;
}>;
export declare const Pulse402PredictionOrderbookSchema: z.ZodObject<{
    venue: z.ZodEnum<["polymarket", "kalshi"]>;
    market_id: z.ZodString;
    window: z.ZodOptional<z.ZodEnum<["1h", "6h", "24h", "7d"]>>;
    limit: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    venue: "polymarket" | "kalshi";
    market_id: string;
    limit?: number | undefined;
    window?: "1h" | "6h" | "24h" | "7d" | undefined;
}, {
    venue: "polymarket" | "kalshi";
    market_id: string;
    limit?: number | undefined;
    window?: "1h" | "6h" | "24h" | "7d" | undefined;
}>;
export declare const Pulse402PredictionHistorySchema: z.ZodObject<{
    pair_id: z.ZodOptional<z.ZodString>;
    window: z.ZodOptional<z.ZodEnum<["1h", "6h", "24h", "7d", "14d"]>>;
    interval: z.ZodOptional<z.ZodEnum<["raw", "5m", "15m", "1h"]>>;
    limit: z.ZodOptional<z.ZodNumber>;
    category: z.ZodOptional<z.ZodString>;
    q: z.ZodOptional<z.ZodString>;
    min_confidence: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    min_confidence?: number | undefined;
    category?: string | undefined;
    limit?: number | undefined;
    window?: "1h" | "6h" | "24h" | "7d" | "14d" | undefined;
    pair_id?: string | undefined;
    interval?: "1h" | "raw" | "5m" | "15m" | undefined;
    q?: string | undefined;
}, {
    min_confidence?: number | undefined;
    category?: string | undefined;
    limit?: number | undefined;
    window?: "1h" | "6h" | "24h" | "7d" | "14d" | undefined;
    pair_id?: string | undefined;
    interval?: "1h" | "raw" | "5m" | "15m" | undefined;
    q?: string | undefined;
}>;
export declare const Pulse402PolymarketWalletSchema: z.ZodObject<{
    address: z.ZodString;
}, "strip", z.ZodTypeAny, {
    address: string;
}, {
    address: string;
}>;
export declare const Pulse402SmartWalletsSchema: z.ZodObject<{
    limit: z.ZodOptional<z.ZodNumber>;
    sort: z.ZodOptional<z.ZodEnum<["smart_score", "pnl", "win_rate", "volume", "portfolio_value"]>>;
    min_win_rate: z.ZodOptional<z.ZodNumber>;
    min_trades: z.ZodOptional<z.ZodNumber>;
    min_pnl: z.ZodOptional<z.ZodNumber>;
    tier: z.ZodOptional<z.ZodEnum<["WHALE_ELITE", "SHARP", "PROFITABLE", "MIXED", "LOSING", "INSUFFICIENT_DATA"]>>;
    category: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    sort?: "smart_score" | "pnl" | "win_rate" | "volume" | "portfolio_value" | undefined;
    category?: string | undefined;
    limit?: number | undefined;
    min_win_rate?: number | undefined;
    min_trades?: number | undefined;
    min_pnl?: number | undefined;
    tier?: "WHALE_ELITE" | "SHARP" | "PROFITABLE" | "MIXED" | "LOSING" | "INSUFFICIENT_DATA" | undefined;
}, {
    sort?: "smart_score" | "pnl" | "win_rate" | "volume" | "portfolio_value" | undefined;
    category?: string | undefined;
    limit?: number | undefined;
    min_win_rate?: number | undefined;
    min_trades?: number | undefined;
    min_pnl?: number | undefined;
    tier?: "WHALE_ELITE" | "SHARP" | "PROFITABLE" | "MIXED" | "LOSING" | "INSUFFICIENT_DATA" | undefined;
}>;
export declare const Pulse402SmartFlowSchema: z.ZodObject<{
    window: z.ZodOptional<z.ZodEnum<["1h", "6h", "24h", "7d", "all"]>>;
    min_score: z.ZodOptional<z.ZodNumber>;
    min_tier: z.ZodOptional<z.ZodEnum<["WHALE_ELITE", "SHARP", "PROFITABLE", "MIXED", "LOSING", "INSUFFICIENT_DATA"]>>;
    min_wallets: z.ZodOptional<z.ZodNumber>;
    category: z.ZodOptional<z.ZodString>;
    contrarian_only: z.ZodOptional<z.ZodBoolean>;
    sort: z.ZodOptional<z.ZodEnum<["net_usd", "wallets", "consensus", "recent_usd"]>>;
    limit: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    sort?: "net_usd" | "wallets" | "consensus" | "recent_usd" | undefined;
    category?: string | undefined;
    limit?: number | undefined;
    window?: "1h" | "6h" | "24h" | "7d" | "all" | undefined;
    min_score?: number | undefined;
    min_tier?: "WHALE_ELITE" | "SHARP" | "PROFITABLE" | "MIXED" | "LOSING" | "INSUFFICIENT_DATA" | undefined;
    min_wallets?: number | undefined;
    contrarian_only?: boolean | undefined;
}, {
    sort?: "net_usd" | "wallets" | "consensus" | "recent_usd" | undefined;
    category?: string | undefined;
    limit?: number | undefined;
    window?: "1h" | "6h" | "24h" | "7d" | "all" | undefined;
    min_score?: number | undefined;
    min_tier?: "WHALE_ELITE" | "SHARP" | "PROFITABLE" | "MIXED" | "LOSING" | "INSUFFICIENT_DATA" | undefined;
    min_wallets?: number | undefined;
    contrarian_only?: boolean | undefined;
}>;
export interface Pulse402ActionProviderOptions {
    /**
     * Hex private key of a Base wallet holding USDC used to pay x402 calls.
     * Defaults to PULSE402_PRIVATE_KEY, then X402_PRIVATE_KEY.
     * When set, it takes precedence over the AgentKit wallet provider.
     */
    privateKey?: string;
    /** API base URL. Defaults to PULSE402_BASE_URL or https://api.pulse402.com. */
    baseUrl?: string;
    /** Per-call spending cap in USD. Defaults to PULSE402_MAX_USD_PER_CALL or 0.05. */
    maxUsdPerCall?: number;
    /**
     * How to obtain the payment signer:
     * - "auto" (default): explicit privateKey / env key if present, otherwise the AgentKit
     *   EVM wallet provider (CdpEvmWalletProvider, ViemWalletProvider, ...) passed to the action.
     * - "privateKey": only use the explicit/env private key.
     * - "walletProvider": only use the AgentKit EVM wallet provider.
     */
    signerSource?: "auto" | "privateKey" | "walletProvider";
    /** HTTP timeout in milliseconds (default 30000). */
    timeoutMs?: number;
    /**
     * Pulse402 API key (free tier or Pro), sent as the X-API-Key header. Defaults to PULSE402_API_KEY.
     * A free key covers the 4 pump.fun actions and the 6 prediction-market actions within separate
     * monthly quotas; a Pro key covers all paid actions. When the key does not cover a call, the action falls
     * back to x402 pay-per-call as usual.
     */
    apiKey?: string;
}
/** Adapt an AgentKit EVM wallet provider to the x402 ClientEvmSigner interface. */
export declare function signerFromWalletProvider(wp: EvmWalletProvider): Pulse402Signer;
/**
 * Coinbase AgentKit action provider for Pulse402 (https://api.pulse402.com).
 *
 * Exposes 11 actions: pulse402_health (free) plus the 10 paid endpoints (x402 per call, or a Pulse402 API key).
 * AgentKit prefixes action names with the provider class name, e.g.
 * "Pulse402ActionProvider_pulse402_gatekeeper".
 */
export declare class Pulse402ActionProvider extends ActionProvider<WalletProvider> {
    private readonly options;
    constructor(options?: Pulse402ActionProviderOptions);
    /** Build the client config for one invocation, choosing the signer. */
    private configFor;
    private run;
    health(walletProvider: WalletProvider, _args: z.infer<typeof Pulse402HealthSchema>): Promise<string>;
    pumpRegime(walletProvider: WalletProvider, _args: z.infer<typeof Pulse402PumpRegimeSchema>): Promise<string>;
    gatekeeper(walletProvider: WalletProvider, args: z.infer<typeof Pulse402GatekeeperSchema>): Promise<string>;
    walletSniperProfile(walletProvider: WalletProvider, args: z.infer<typeof Pulse402WalletSniperProfileSchema>): Promise<string>;
    deployerReputation(walletProvider: WalletProvider, args: z.infer<typeof Pulse402DeployerReputationSchema>): Promise<string>;
    predictionSpreads(walletProvider: WalletProvider, args: z.infer<typeof Pulse402PredictionSpreadsSchema>): Promise<string>;
    predictionOrderbook(walletProvider: WalletProvider, args: z.infer<typeof Pulse402PredictionOrderbookSchema>): Promise<string>;
    predictionHistory(walletProvider: WalletProvider, args: z.infer<typeof Pulse402PredictionHistorySchema>): Promise<string>;
    polymarketWallet(walletProvider: WalletProvider, args: z.infer<typeof Pulse402PolymarketWalletSchema>): Promise<string>;
    smartWallets(walletProvider: WalletProvider, args: z.infer<typeof Pulse402SmartWalletsSchema>): Promise<string>;
    smartFlow(walletProvider: WalletProvider, args: z.infer<typeof Pulse402SmartFlowSchema>): Promise<string>;
    /**
     * Pulse402 payments are signed EIP-712 authorizations for USDC on Base, so any EVM
     * wallet provider can pay regardless of the network it is currently connected to.
     * Returns true for EVM networks (and when the network is unknown).
     */
    supportsNetwork(network: Network): boolean;
}
/** Factory matching the AgentKit convention, e.g. pulse402ActionProvider({ maxUsdPerCall: 0.05 }). */
export declare function pulse402ActionProvider(options?: Pulse402ActionProviderOptions): Pulse402ActionProvider;
export { ENDPOINTS as PULSE402_ENDPOINTS } from "./pulse402-client.js";
