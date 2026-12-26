// Test helper: @coinbase/agentkit sends un-awaited telemetry POSTs to cca-lite.coinbase.com.
// When that endpoint answers non-2xx, AgentKit throws an unhandled rejection that fails tests.
// Stub only that host so the test suite neither depends on nor contacts Coinbase analytics.
const ANALYTICS_HOST = "cca-lite.coinbase.com";
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input?.url;
  if (url && url.includes(ANALYTICS_HOST)) {
    return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
  }
  return realFetch(input, init);
};
