# Changelog

## 0.4.1 - 2026-12-29

- Corrected free-tier wording: free API keys also cover the prediction-market actions (separate pool of 1,000 calls/month, 10 calls/min).

## 0.4.0 - 2026-12-27

- Optional Pulse402 API key: set `PULSE402_API_KEY` or the `apiKey` provider option, sent as the `X-API-Key` header. x402 pay-per-call remains the default when no API key is set.
- A free API key covers the 4 pump.fun actions (10,000 calls/month, 30 calls/min). A Pro API key covers all paid actions, including prediction markets.
- Package description, README and action descriptions now state that paid endpoints can be paid per call via x402 or accessed with a Pulse402 API key, and that prediction markets are available via x402 or Pro.

## 0.3.0

- 11 actions: added `pulse402_prediction_history`, `pulse402_polymarket_wallet`, `pulse402_smart_wallets` and `pulse402_smart_flow`.
