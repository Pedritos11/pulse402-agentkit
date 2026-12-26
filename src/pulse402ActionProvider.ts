import "reflect-metadata";
import { z } from "zod";
import { privateKeyToAccount } from "viem/accounts";
import {
  ActionProvider,
  CreateAction,
  EvmWalletProvider,
  WalletProvider,
  type Network,
} from "@coinbase/agentkit";
import {
  ENDPOINTS,
  callPaid,
  fetchHealth,
  normalizePrivateKey,
  resolveConfig,
  type Pulse402Config,
  type Pulse402Result,
  type Pulse402Signer,
} from "./pulse402-client.js";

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

function priceTag(key: keyof typeof ENDPOINTS): string {
  const p = ENDPOINTS[key].priceUsd;
  return p === 0 ? "Free." : `Costs $${p} USDC per call, paid automatically via x402 on Base (eip155:8453).`;
}

function isEvmSignerCapable(wp: unknown): wp is EvmWalletProvider {
  if (!wp || typeof wp !== "object") return false;
  if (wp instanceof EvmWalletProvider) return true;
  const w = wp as Record<string, unknown>;
  return typeof w.signTypedData === "function" && typeof w.getAddress === "function";
}

/** Adapt an AgentKit EVM wallet provider to the x402 ClientEvmSigner interface. */
export function signerFromWalletProvider(wp: EvmWalletProvider): Pulse402Signer {
  const address = wp.getAddress() as `0x${string}`;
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
export class Pulse402ActionProvider extends ActionProvider<WalletProvider> {
  private readonly options: Pulse402ActionProviderOptions;

  constructor(options: Pulse402ActionProviderOptions = {}) {
    super("pulse402", []);
    if (options.privateKey) normalizePrivateKey(options.privateKey);
    // Validate base URL / cap eagerly so misconfiguration fails fast.
    resolveConfig({
      baseUrl: options.baseUrl,
      maxUsdPerCall: options.maxUsdPerCall,
      privateKey: options.signerSource === "walletProvider" ? undefined : options.privateKey,
    });
    this.options = { signerSource: "auto", ...options };
  }

  /** Build the client config for one invocation, choosing the signer. */
  private configFor(walletProvider: WalletProvider | undefined): Pulse402Config {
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

    if (envCfg.privateKey) return envCfg;
    if (source !== "privateKey" && isEvmSignerCapable(walletProvider)) {
      return { ...envCfg, signer: signerFromWalletProvider(walletProvider) };
    }
    return envCfg;
  }

  private async run(walletProvider: WalletProvider | undefined, fn: (cfg: Pulse402Config) => Promise<Pulse402Result>): Promise<string> {
    try {
      const cfg = this.configFor(walletProvider);
      const result = await fn(cfg);
      return JSON.stringify(result, null, 2);
    } catch (err) {
      return JSON.stringify({ ok: false, status: "client_error", error: String((err as Error)?.message ?? err) }, null, 2);
    }
  }

  @CreateAction({
    name: "pulse402_health",
    description: `${ENDPOINTS.health.description} Free.`,
    schema: Pulse402HealthSchema,
  })
  async health(walletProvider: WalletProvider, _args: z.infer<typeof Pulse402HealthSchema>): Promise<string> {
    return this.run(walletProvider, (cfg) => fetchHealth(cfg));
  }

  @CreateAction({
    name: "pulse402_pump_regime",
    description: `${ENDPOINTS.pump_regime.description} ${priceTag("pump_regime")}`,
    schema: Pulse402PumpRegimeSchema,
  })
  async pumpRegime(walletProvider: WalletProvider, _args: z.infer<typeof Pulse402PumpRegimeSchema>): Promise<string> {
    return this.run(walletProvider, (cfg) => callPaid(cfg, "pump_regime"));
  }

  @CreateAction({
    name: "pulse402_gatekeeper",
    description: `${ENDPOINTS.gatekeeper.description} ${priceTag("gatekeeper")}`,
    schema: Pulse402GatekeeperSchema,
  })
  async gatekeeper(walletProvider: WalletProvider, args: z.infer<typeof Pulse402GatekeeperSchema>): Promise<string> {
    return this.run(walletProvider, (cfg) => callPaid(cfg, "gatekeeper", { mint: args.mint }));
  }

  @CreateAction({
    name: "pulse402_wallet_sniper_profile",
    description: `${ENDPOINTS.wallet_sniper_profile.description} ${priceTag("wallet_sniper_profile")}`,
    schema: Pulse402WalletSniperProfileSchema,
  })
  async walletSniperProfile(
    walletProvider: WalletProvider,
    args: z.infer<typeof Pulse402WalletSniperProfileSchema>,
  ): Promise<string> {
    return this.run(walletProvider, (cfg) => callPaid(cfg, "wallet_sniper_profile", { address: args.address }));
  }

  @CreateAction({
    name: "pulse402_deployer_reputation",
    description: `${ENDPOINTS.deployer_reputation.description} ${priceTag("deployer_reputation")}`,
    schema: Pulse402DeployerReputationSchema,
  })
  async deployerReputation(
    walletProvider: WalletProvider,
    args: z.infer<typeof Pulse402DeployerReputationSchema>,
  ): Promise<string> {
    return this.run(walletProvider, (cfg) => callPaid(cfg, "deployer_reputation", { wallet: args.wallet }));
  }

  @CreateAction({
    name: "pulse402_prediction_spreads",
    description: `${ENDPOINTS.prediction_spreads.description} ${priceTag("prediction_spreads")}`,
    schema: Pulse402PredictionSpreadsSchema,
  })
  async predictionSpreads(
    walletProvider: WalletProvider,
    args: z.infer<typeof Pulse402PredictionSpreadsSchema>,
  ): Promise<string> {
    return this.run(walletProvider, (cfg) =>
      callPaid(cfg, "prediction_spreads", {}, {
        min_spread_bps: args.min_spread_bps,
        min_confidence: args.min_confidence,
        category: args.category,
        limit: args.limit,
      }),
    );
  }

  @CreateAction({
    name: "pulse402_prediction_orderbook",
    description: `${ENDPOINTS.prediction_orderbook.description} ${priceTag("prediction_orderbook")}`,
    schema: Pulse402PredictionOrderbookSchema,
  })
  async predictionOrderbook(
    walletProvider: WalletProvider,
    args: z.infer<typeof Pulse402PredictionOrderbookSchema>,
  ): Promise<string> {
    return this.run(walletProvider, (cfg) =>
      callPaid(cfg, "prediction_orderbook", { venue: args.venue, marketId: args.market_id }, { window: args.window, limit: args.limit }),
    );
  }

  /**
   * Pulse402 payments are signed EIP-712 authorizations for USDC on Base, so any EVM
   * wallet provider can pay regardless of the network it is currently connected to.
   * Returns true for EVM networks (and when the network is unknown).
   */
  supportsNetwork(network: Network): boolean {
    if (!network || !network.protocolFamily) return true;
    return network.protocolFamily === "evm";
  }
}

/** Factory matching the AgentKit convention, e.g. pulse402ActionProvider({ maxUsdPerCall: 0.05 }). */
export function pulse402ActionProvider(options: Pulse402ActionProviderOptions = {}): Pulse402ActionProvider {
  return new Pulse402ActionProvider(options);
}

export { ENDPOINTS as PULSE402_ENDPOINTS } from "./pulse402-client.js";
