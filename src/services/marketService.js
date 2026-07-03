const axios = require('axios');
const { coingeckoApiUrl, coingeckoApiKey, marketPollIntervalMs, marketBroadcastIntervalMs } = require('../config/env');
const { COIN_IDS } = require('../config/coins');
const { withServerTime } = require('../utils/response');
const sseService = require('./sseService');

const FALLBACK_PRICES = {
  bitcoin: { usd: 65000, change24h: 0 },
  ethereum: { usd: 3500, change24h: 0 },
  solana: { usd: 150, change24h: 0 },
  ripple: { usd: 0.55, change24h: 0 },
  cardano: { usd: 0.45, change24h: 0 },
  dogecoin: { usd: 0.12, change24h: 0 },
  'avalanche-2': { usd: 35, change24h: 0 },
  chainlink: { usd: 14, change24h: 0 },
};

const MIN_POLL_MS = 5_000;
const MAX_POLL_MS = 120_000;
const MAX_BACKOFF_MS = 300_000;

let priceCache = { ...FALLBACK_PRICES };
let lastUpdatedAt = null;
let lastErrorAt = null;
let lastErrorMessage = null;
let consecutiveFailures = 0;
let currentPollMs = marketPollIntervalMs;
let pollTimer = null;
let broadcastTimer = null;
let isFetching = false;

const buildHeaders = () => {
  const headers = { Accept: 'application/json' };
  if (coingeckoApiKey) {
    headers['x-cg-demo-api-key'] = coingeckoApiKey;
  }
  return headers;
};

const broadcastPrices = (stale = false) => {
  sseService.broadcast(
    'price-updated',
    withServerTime({
      prices: priceCache,
      lastUpdatedAt,
      stale,
      lastErrorAt,
      lastErrorMessage,
    })
  );
};

const scheduleNextPoll = (delayMs = currentPollMs) => {
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = setTimeout(runPollCycle, delayMs);
};

const runPollCycle = async () => {
  await fetchPrices();
  scheduleNextPoll();
};

const fetchPrices = async () => {
  if (isFetching) return;
  isFetching = true;

  try {
    const ids = COIN_IDS.join(',');
    const { data } = await axios.get(`${coingeckoApiUrl}/simple/price`, {
      params: { ids, vs_currencies: 'usd', include_24hr_change: true },
      headers: buildHeaders(),
      timeout: 15000,
      validateStatus: (status) => status < 500,
    });

    if (data?.status?.error_code === 429 || data?.status?.error_code === 1020) {
      throw Object.assign(new Error(data.status.error_message || 'Rate limited'), {
        isRateLimit: true,
        retryAfterMs: 60_000,
      });
    }

    const hasPrices = COIN_IDS.some((id) => data?.[id]?.usd != null);
    if (!hasPrices) {
      throw new Error(data?.status?.error_message || 'No price data returned from CoinGecko');
    }

    priceCache = Object.fromEntries(
      Object.entries(data)
        .filter(([id]) => COIN_IDS.includes(id))
        .map(([id, val]) => [id, { usd: val.usd, change24h: val.usd_24h_change ?? 0 }])
    );

    lastUpdatedAt = Date.now();
    lastErrorAt = null;
    lastErrorMessage = null;
    consecutiveFailures = 0;
    currentPollMs = marketPollIntervalMs;
  } catch (err) {
    consecutiveFailures += 1;
    lastErrorAt = Date.now();
    lastErrorMessage = err.message;

    if (!Object.keys(priceCache).length) {
      priceCache = { ...FALLBACK_PRICES };
      lastUpdatedAt = Date.now();
    }

    const isRateLimit = err.isRateLimit || err.response?.status === 429;
    const retryAfterHeader = Number(err.response?.headers?.['retry-after']);
    const retryAfterMs = Number.isFinite(retryAfterHeader) && retryAfterHeader > 0
      ? retryAfterHeader * 1000
      : err.retryAfterMs || Math.min(MAX_BACKOFF_MS, currentPollMs * 2 ** consecutiveFailures);

    if (isRateLimit) {
      currentPollMs = Math.min(MAX_POLL_MS, Math.max(MIN_POLL_MS, retryAfterMs));
      if (consecutiveFailures === 1 || consecutiveFailures % 5 === 0) {
        console.warn(
          `CoinGecko rate limited (429). Using cached prices. Next fetch in ${Math.round(currentPollMs / 1000)}s.`
        );
      }
    } else if (consecutiveFailures === 1 || consecutiveFailures % 5 === 0) {
      console.warn(`CoinGecko fetch failed: ${err.message}. Serving cached prices.`);
    }
  } finally {
    isFetching = false;
  }
};

const startPolling = () => {
  if (pollTimer) clearTimeout(pollTimer);
  if (broadcastTimer) clearInterval(broadcastTimer);

  runPollCycle();

  broadcastTimer = setInterval(() => {
    broadcastPrices(consecutiveFailures > 0);
  }, marketBroadcastIntervalMs);
};

const getPrice = (coinId) => priceCache[coinId]?.usd ?? null;

const getAllPrices = () => ({ ...priceCache });

const getMarketOverview = () =>
  withServerTime({
    prices: priceCache,
    lastUpdatedAt,
    stale: consecutiveFailures > 0,
    lastErrorAt,
    lastErrorMessage,
    pollIntervalMs: currentPollMs,
    broadcastIntervalMs: marketBroadcastIntervalMs,
  });

module.exports = { startPolling, fetchPrices, getPrice, getAllPrices, getMarketOverview };
