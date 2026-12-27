/** Normalize a hex private key (adds 0x if missing). Throws Pulse402ConfigError on bad format. */
export function normalizePrivateKey(pk: any): string;
/**
 * Resolve configuration from explicit options and environment variables.
 * Options win over env vars.
 */
export function resolveConfig(options?: {}, env?: NodeJS.ProcessEnv): {
    baseUrl: any;
    maxUsdPerCall: number;
    privateKey: string | undefined;
    apiKey: any;
    signer: any;
    timeoutMs: number;
    fetch: any;
    userAgent: any;
};
/** Build a request URL for an endpoint key with path params and query params. */
export function buildUrl(baseUrl: any, endpointKey: any, pathParams?: {}, query?: {}): string;
/**
 * Pick and validate the payment option we are willing to pay.
 * Returns { requirement } or { error }.
 */
export function selectRequirement(paymentRequired: any): {
    error: string;
    requirement?: undefined;
    atomic?: undefined;
} | {
    requirement: any;
    atomic: string;
    error?: undefined;
};
/** Free health check. Never pays. */
export function fetchHealth(cfg: any): Promise<{
    ok: any;
    http_status: any;
    url: string;
    paid: boolean;
    data: any;
    status?: undefined;
    error?: undefined;
} | {
    ok: boolean;
    status: string;
    url: string;
    error: string;
    http_status?: undefined;
    paid?: undefined;
    data?: undefined;
}>;
/**
 * Call a paid Pulse402 endpoint with automatic x402 payment.
 * Always resolves to a structured result object; never throws for protocol/payment issues.
 */
export function callPaid(cfg: any, endpointKey: any, pathParams?: {}, query?: {}): Promise<{
    error: string;
    endpoint: string;
    url: string;
    list_price_usd: any;
    ok: boolean;
    status: string;
} | {
    paid: boolean;
    data: any;
    endpoint: string;
    url: string;
    list_price_usd: any;
    ok: any;
    http_status: any;
} | {
    http_status: number;
    error: string;
    endpoint: string;
    url: string;
    list_price_usd: any;
    ok: boolean;
    status: string;
} | {
    http_status: number;
    payment_required: {
        scheme: any;
        network: any;
        asset: any;
        asset_name: any;
        payTo: any;
        amount_atomic: any;
        price_usd: number;
        max_timeout_seconds: any;
    };
    max_usd_per_call: any;
    signed: boolean;
    message: string;
    endpoint: string;
    url: string;
    list_price_usd: any;
    ok: boolean;
    status: string;
} | {
    http_status: number;
    payment_required: {
        scheme: any;
        network: any;
        asset: any;
        asset_name: any;
        payTo: any;
        amount_atomic: any;
        price_usd: number;
        max_timeout_seconds: any;
    };
    max_usd_per_call: any;
    signed: boolean;
    message: string;
    setup: {
        env: string;
        fallback_env: string;
        instructions: string;
    };
    endpoint: string;
    url: string;
    list_price_usd: any;
    ok: boolean;
    status: string;
    dry_run: boolean;
} | {
    payment_required: {
        scheme: any;
        network: any;
        asset: any;
        asset_name: any;
        payTo: any;
        amount_atomic: any;
        price_usd: number;
        max_timeout_seconds: any;
    };
    error: string;
    endpoint: string;
    url: string;
    list_price_usd: any;
    ok: boolean;
    status: string;
} | {
    signed: boolean;
    error: string;
    endpoint: string;
    url: string;
    list_price_usd: any;
    ok: boolean;
    status: string;
} | {
    http_status: number;
    payment_required: {
        scheme: any;
        network: any;
        asset: any;
        asset_name: any;
        payTo: any;
        amount_atomic: any;
        price_usd: number;
        max_timeout_seconds: any;
    };
    payer: any;
    error: string;
    data: any;
    endpoint: string;
    url: string;
    list_price_usd: any;
    ok: boolean;
    status: string;
} | {
    paid: boolean;
    payment: {
        payer: any;
        amount_usd: number;
        network: any;
        transaction: any;
        settlement_success: any;
    };
    data: any;
    endpoint: string;
    url: string;
    list_price_usd: any;
    ok: any;
    http_status: any;
}>;
export const DEFAULT_BASE_URL: "https://api.pulse402.com";
export const DEFAULT_MAX_USD_PER_CALL: 0.05;
export const BASE_MAINNET: "eip155:8453";
export const BASE_USDC: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const USDC_DECIMALS: 6;
export const VERSION: "0.4.0";
export namespace ENDPOINTS {
    namespace health {
        let tool: string;
        let method: string;
        let path: string;
        let priceUsd: number;
        let description: string;
    }
    namespace pump_regime {
        let tool_1: string;
        export { tool_1 as tool };
        let method_1: string;
        export { method_1 as method };
        let path_1: string;
        export { path_1 as path };
        let priceUsd_1: number;
        export { priceUsd_1 as priceUsd };
        let description_1: string;
        export { description_1 as description };
    }
    namespace gatekeeper {
        let tool_2: string;
        export { tool_2 as tool };
        let method_2: string;
        export { method_2 as method };
        let path_2: string;
        export { path_2 as path };
        let priceUsd_2: number;
        export { priceUsd_2 as priceUsd };
        let description_2: string;
        export { description_2 as description };
    }
    namespace wallet_sniper_profile {
        let tool_3: string;
        export { tool_3 as tool };
        let method_3: string;
        export { method_3 as method };
        let path_3: string;
        export { path_3 as path };
        let priceUsd_3: number;
        export { priceUsd_3 as priceUsd };
        let description_3: string;
        export { description_3 as description };
    }
    namespace deployer_reputation {
        let tool_4: string;
        export { tool_4 as tool };
        let method_4: string;
        export { method_4 as method };
        let path_4: string;
        export { path_4 as path };
        let priceUsd_4: number;
        export { priceUsd_4 as priceUsd };
        let description_4: string;
        export { description_4 as description };
    }
    namespace prediction_spreads {
        let tool_5: string;
        export { tool_5 as tool };
        let method_5: string;
        export { method_5 as method };
        let path_5: string;
        export { path_5 as path };
        let priceUsd_5: number;
        export { priceUsd_5 as priceUsd };
        let description_5: string;
        export { description_5 as description };
    }
    namespace prediction_orderbook {
        let tool_6: string;
        export { tool_6 as tool };
        let method_6: string;
        export { method_6 as method };
        let path_6: string;
        export { path_6 as path };
        let priceUsd_6: number;
        export { priceUsd_6 as priceUsd };
        let description_6: string;
        export { description_6 as description };
    }
    namespace prediction_history {
        let tool_7: string;
        export { tool_7 as tool };
        let method_7: string;
        export { method_7 as method };
        let path_7: string;
        export { path_7 as path };
        let priceUsd_7: number;
        export { priceUsd_7 as priceUsd };
        let description_7: string;
        export { description_7 as description };
    }
    namespace polymarket_wallet {
        let tool_8: string;
        export { tool_8 as tool };
        let method_8: string;
        export { method_8 as method };
        let path_8: string;
        export { path_8 as path };
        let priceUsd_8: number;
        export { priceUsd_8 as priceUsd };
        let description_8: string;
        export { description_8 as description };
    }
    namespace smart_wallets {
        let tool_9: string;
        export { tool_9 as tool };
        let method_9: string;
        export { method_9 as method };
        let path_9: string;
        export { path_9 as path };
        let priceUsd_9: number;
        export { priceUsd_9 as priceUsd };
        let description_9: string;
        export { description_9 as description };
    }
    namespace smart_flow {
        let tool_10: string;
        export { tool_10 as tool };
        let method_10: string;
        export { method_10 as method };
        let path_10: string;
        export { path_10 as path };
        let priceUsd_10: number;
        export { priceUsd_10 as priceUsd };
        let description_10: string;
        export { description_10 as description };
    }
}
export class Pulse402ConfigError extends Error {
}
