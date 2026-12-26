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
}
/** Adapt an AgentKit EVM wallet provider to the x402 ClientEvmSigner interface. */
export declare function signerFromWalletProvider(wp: EvmWalletProvider): Pulse402Signer;
/**
 * Coinbase AgentKit action provider for Pulse402 (https://api.pulse402.com).
 *
 * Exposes 7 actions: pulse402_health (free) plus the 6 paid x402 endpoints.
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
