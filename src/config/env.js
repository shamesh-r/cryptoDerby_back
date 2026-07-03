require('dotenv').config();

module.exports = {
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/crypto-derby',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  initialWalletBalance: Number(process.env.INITIAL_WALLET_BALANCE) || 10000,
  coingeckoApiUrl: process.env.COINGECKO_API_URL || 'https://api.coingecko.com/api/v3',
  coingeckoApiKey: process.env.COINGECKO_API_KEY || '',
  marketPollIntervalMs: Number(process.env.MARKET_POLL_INTERVAL_MS) || 5_000,
  marketBroadcastIntervalMs: Number(process.env.MARKET_BROADCAST_INTERVAL_MS) || 5_000,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
};
